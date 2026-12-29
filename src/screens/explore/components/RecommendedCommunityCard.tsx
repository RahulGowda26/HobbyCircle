// RecommendedCommunityCard — Horizontal card for the "Recommended for You" section
// Visual-rich card with cover photo, hobby badge, name, description, member count

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { FontFamily, Radii } from '../../../theme';
import type { CommunityWithDetails } from '../../../types/community';
import { CommunityService } from '../../../services/community.service';
import { getHobbyImageUrl, getAvatarImageUrl } from '../../../constants/images';

const BLUE_ACCENT = '#A6BB58';
const BLUE_ACCENT_LIGHT = 'rgba(166,187,88,0.1)';
const BLUE_ACCENT_BORDER = '#3D4D18';
const CARD_BG = '#0C111A';
const CARD_BORDER = 'rgba(255,255,255,0.08)';
const TEXT_PRIMARY = '#F5F5F5';
const TEXT_SECONDARY = '#9299A3';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = (SCREEN_WIDTH - 40 - 12) / 2; // 2 cards visible + peek

interface RecommendedCommunityCardProps {
  community: CommunityWithDetails;
  onPress: (community: CommunityWithDetails) => void;
  memberAvatars?: { userId: string; avatarUrl: string | null; firstName: string }[];
}

export const RecommendedCommunityCard = React.memo(function RecommendedCommunityCard({
  community,
  onPress,
  memberAvatars: initialAvatars = [],
}: RecommendedCommunityCardProps) {
  const [memberAvatars, setMemberAvatars] = React.useState(
    initialAvatars && initialAvatars.length > 0
      ? initialAvatars
      : community.member_avatars || []
  );

  React.useEffect(() => {
    if (initialAvatars && initialAvatars.length > 0) {
      setMemberAvatars(initialAvatars);
    } else if (community.member_avatars && community.member_avatars.length > 0) {
      setMemberAvatars(community.member_avatars);
    } else {
      CommunityService.getCommunityMemberAvatars(community.id, 3).then(setMemberAvatars);
    }
  }, [community.id, community.member_avatars, initialAvatars]);

  const [imageUri, setImageUri] = React.useState<string>(
    community.cover_url ||
    community.avatar_url ||
    getHobbyImageUrl(community.hobby?.name)
  );

  React.useEffect(() => {
    setImageUri(
      community.cover_url ||
      community.avatar_url ||
      getHobbyImageUrl(community.hobby?.name)
    );
  }, [community.cover_url, community.avatar_url, community.hobby?.name]);

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.9}
      onPress={() => onPress(community)}
    >
      {/* Cover Image */}
      <View style={styles.coverContainer}>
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
          colors={['transparent', 'rgba(15, 20, 25, 0.85)']}
          style={styles.coverGradient}
        />

        {/* Hobby Badge */}
        {community.hobby?.name && (
          <View style={styles.hobbyBadge}>
            <Text style={styles.hobbyBadgeText}>
              {community.hobby.name.toUpperCase()}
            </Text>
          </View>
        )}
      </View>

      {/* Content */}
      <View style={styles.contentContainer}>
        <Text style={styles.communityName} numberOfLines={1}>
          {community.name}
        </Text>

        {community.description && (
          <Text style={styles.description} numberOfLines={2}>
            {community.description}
          </Text>
        )}

        {/* Footer: avatars + member count */}
        <View style={styles.footerRow}>
          <View style={styles.avatarStack}>
            {memberAvatars.slice(0, 3).map((member, index) => (
              <Image
                key={member.userId}
                source={{
                  uri: member.avatarUrl || getAvatarImageUrl(member.firstName),
                }}
                style={[
                  styles.memberAvatar,
                  { marginLeft: index > 0 ? -6 : 0, zIndex: 3 - index },
                ]}
              />
            ))}
          </View>
          <Text style={styles.memberCount}>
            {community.member_count} {community.member_count === 1 ? 'member' : 'members'}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    backgroundColor: CARD_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    overflow: 'hidden',
    marginRight: 12,
  },
  coverContainer: {
    width: '100%',
    height: 100,
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverGradient: {
    ...StyleSheet.absoluteFill,
  },
  hobbyBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(166,187,88,0.18)',
    borderWidth: 1,
    borderColor: BLUE_ACCENT_BORDER,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.full,
  },
  hobbyBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 8.5,
    color: '#A6BB58',
    letterSpacing: 0.6,
  },
  contentContainer: {
    padding: 12,
  },
  communityName: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: TEXT_PRIMARY,
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  description: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    lineHeight: 16,
    color: TEXT_SECONDARY,
    marginBottom: 10,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 6,
  },
  memberAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: CARD_BG,
  },
  memberCount: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: TEXT_SECONDARY,
  },
});
