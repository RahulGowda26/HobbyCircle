// FeaturedCommunityCard — Large hero community card for the Communities section
// Dark design with electric-blue accents per the locked reference

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { FontFamily, Radii } from '../../../theme';
import type { CommunityWithDetails } from '../../../types/community';
import { CommunityService } from '../../../services/community.service';
import { getHobbyImageUrl, getAvatarImageUrl } from '../../../constants/images';

// Communities section neutral dark palette
const BLUE_ACCENT = '#F5F5F5';
const BLUE_ACCENT_LIGHT = 'rgba(255, 255, 255, 0.08)';
const BLUE_ACCENT_BORDER = '#1E2330';
const CARD_BG = '#121416';
const CARD_BORDER = '#303338';
const TEXT_PRIMARY = '#F5F5F5';
const TEXT_SECONDARY = '#B0B3B8';
const TEXT_MUTED = '#777C83';
const ACTIVE_GREEN = '#22C55E';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH - 40;

interface FeaturedCommunityCardProps {
  community: CommunityWithDetails;
  onPress: (community: CommunityWithDetails) => void;
  onJoin: (community: CommunityWithDetails) => void;
  onRequestJoin: (community: CommunityWithDetails) => void;
  isProcessing?: boolean;
}

export const FeaturedCommunityCard = React.memo(function FeaturedCommunityCard({
  community,
  onPress,
  onJoin,
  onRequestJoin,
  isProcessing = false,
}: FeaturedCommunityCardProps) {
  const [memberAvatars, setMemberAvatars] = useState<
    { userId: string; avatarUrl: string | null; firstName: string }[]
  >(community.member_avatars || []);

  useEffect(() => {
    if (!community.member_avatars || community.member_avatars.length === 0) {
      CommunityService.getCommunityMemberAvatars(community.id, 4).then(setMemberAvatars);
    } else {
      setMemberAvatars(community.member_avatars);
    }
  }, [community.id, community.member_avatars]);

  const [imageUri, setImageUri] = useState<string>(
    community.cover_url ||
    community.avatar_url ||
    getHobbyImageUrl(community.hobby?.name)
  );

  useEffect(() => {
    setImageUri(
      community.cover_url ||
      community.avatar_url ||
      getHobbyImageUrl(community.hobby?.name)
    );
  }, [community.cover_url, community.avatar_url, community.hobby?.name]);

  const isJoined = !!community.user_role || community.user_membership_status === 'joined';
  const isPending = community.user_membership_status === 'requested';
  const isFull =
    community.is_capacity_locked ||
    (community.member_limit !== null && community.member_count >= community.member_limit);

  const locationDisplay = community.city || community.location_name || null;
  const distanceDisplay = community.distance_km != null ? `${community.distance_km} km away` : null;
  const fullLocationText = locationDisplay && distanceDisplay ? `${locationDisplay} · ${distanceDisplay}` : (distanceDisplay || locationDisplay);

  const handleActionPress = () => {
    if (isProcessing || isJoined || isPending || isFull) return;
    if (community.join_rule === 'request_to_join') {
      onRequestJoin(community);
    } else {
      onJoin(community);
    }
  };

  const getActionLabel = () => {
    if (isJoined) return 'Joined';
    if (isPending) return 'Request Pending';
    if (isFull) return 'Full';
    if (community.join_rule === 'request_to_join') return 'Request to Join';
    return 'Join Community';
  };

  const getActionStyle = () => {
    if (isJoined) return [styles.joinBtn, styles.joinedBtn];
    if (isPending) return [styles.joinBtn, styles.joinedBtn];
    if (isFull) return [styles.joinBtn, { opacity: 0.5 }];
    return styles.joinBtn;
  };

  const getActionTextStyle = () => {
    if (isJoined || isPending) return [styles.joinBtnText, styles.joinedBtnText];
    if (isFull) return [styles.joinBtnText, { color: '#888888' }];
    return styles.joinBtnText;
  };

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.92}
      onPress={() => onPress(community)}
    >
      {/* Background Poster Image */}
      <Image
        source={{ uri: imageUri }}
        style={styles.coverImage}
        resizeMode="cover"
        onError={() => {
          const fallback = getHobbyImageUrl(community.hobby?.name);
          if (imageUri !== fallback) {
            setImageUri(fallback);
          }
        }}
      />
      <LinearGradient
        colors={['rgba(9, 10, 11, 0.2)', 'rgba(9, 10, 11, 0.6)', 'rgba(9, 10, 11, 0.95)']}
        locations={[0, 0.45, 1]}
        style={styles.coverGradient}
      />

      {/* Top Badges */}
      <View style={styles.topRow}>
        <View style={styles.featuredBadge}>
          <Ionicons name="star" size={11} color="#F59E0B" style={{ marginRight: 4 }} />
          <Text style={styles.featuredBadgeText}>Featured</Text>
        </View>
      </View>

      {/* Bottom Poster Content */}
      <View style={styles.contentContainer}>
        {/* Community Name */}
        <Text style={styles.communityName} numberOfLines={1}>
          {community.name}
        </Text>

        {/* Tagline / Subtitle */}
        <Text style={styles.tagline} numberOfLines={1}>
          {community.description || 'Explore • Connect • Conquer'}
        </Text>

        {/* Bottom Row: Members & White Join Button */}
        <View style={styles.footerRow}>
          <View style={styles.membersSection}>
            <View style={styles.avatarStack}>
              {memberAvatars.slice(0, 3).map((member, index) => (
                <Image
                  key={member.userId}
                  source={{
                    uri: member.avatarUrl || getAvatarImageUrl(member.firstName),
                  }}
                  style={[
                    styles.memberAvatar,
                    { marginLeft: index > 0 ? -8 : 0, zIndex: 3 - index },
                  ]}
                />
              ))}
              {memberAvatars.length === 0 && (
                <View style={styles.memberAvatarPlaceholder}>
                  <Ionicons name="people" size={12} color={TEXT_SECONDARY} />
                </View>
              )}
            </View>
            <Text style={styles.memberCount}>
              {community.member_count >= 1000
                ? `${(community.member_count / 1000).toFixed(1)}K`
                : community.member_count}{' '}
              members
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.joinBtn, isJoined && styles.joinedBtn]}
            onPress={(e) => {
              e.stopPropagation();
              handleActionPress();
            }}
            activeOpacity={0.8}
            disabled={isProcessing || isPending || isFull}
          >
            {isProcessing ? (
              <ActivityIndicator size="small" color="#090A0B" />
            ) : (
              <Text style={[styles.joinBtnText, isJoined && styles.joinedBtnText]}>
                {isJoined ? 'Joined' : isPending ? 'Pending' : 'Join'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    height: 220,
    borderRadius: 18,
    overflow: 'hidden',
    marginHorizontal: 16,
    position: 'relative',
    justifyContent: 'space-between',
    backgroundColor: '#0C111A',
  },
  coverImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  coverGradient: {
    ...StyleSheet.absoluteFill,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  featuredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 17, 21, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: Radii.full,
  },
  featuredBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#F59E0B',
  },
  contentContainer: {
    padding: 14,
  },
  communityName: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  tagline: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#CBD5E1',
    fontStyle: 'italic',
    marginBottom: 10,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  membersSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  memberAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#090A0B',
    backgroundColor: '#1E293B',
  },
  memberAvatarPlaceholder: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#1A2332',
    justifyContent: 'center',
    alignItems: 'center',
  },
  memberCount: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#E2E8F0',
  },
  joinBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinedBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  joinBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#090A0B',
  },
  joinedBtnText: {
    color: '#FFFFFF',
  },
});
