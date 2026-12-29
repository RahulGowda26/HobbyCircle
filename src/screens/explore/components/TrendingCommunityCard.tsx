// TrendingCommunityCard — Compact horizontal card for the "Trending Communities" section
// Visually distinct from Recommended: smaller cover, community name, member count, arrow

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Radii } from '../../../theme';
import type { CommunityWithDetails } from '../../../types/community';
import { CommunityService } from '../../../services/community.service';
import { getHobbyImageUrl, getAvatarImageUrl } from '../../../constants/images';

const CARD_BG = '#121416';
const CARD_BORDER = '#303338';
const TEXT_PRIMARY = '#F5F5F5';
const TEXT_SECONDARY = '#B0B3B8';
const TEXT_MUTED = '#777C83';
const BLUE_ACCENT = '#F5F5F5';

interface TrendingCommunityCardProps {
  community: CommunityWithDetails;
  onPress: (community: CommunityWithDetails) => void;
  memberAvatars?: { userId: string; avatarUrl: string | null; firstName: string }[];
}

export const TrendingCommunityCard = React.memo(function TrendingCommunityCard({
  community,
  onPress,
  memberAvatars: initialAvatars = [],
}: TrendingCommunityCardProps) {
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
      {/* Small Cover Image */}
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

      {/* Content */}
      <View style={styles.contentContainer}>
        <Text style={styles.communityName} numberOfLines={1}>
          {community.name}
        </Text>

        <View style={styles.metaRow}>
          {/* Member Avatars */}
          <View style={styles.avatarStack}>
            {memberAvatars.slice(0, 3).map((member, index) => (
              <Image
                key={member.userId}
                source={{
                  uri: member.avatarUrl || getAvatarImageUrl(member.firstName),
                }}
                style={[
                  styles.memberAvatar,
                  { marginLeft: index > 0 ? -5 : 0, zIndex: 3 - index },
                ]}
              />
            ))}
          </View>
          <Text style={styles.memberCount}>
            {community.member_count} {community.member_count === 1 ? 'member' : 'members'}
          </Text>
        </View>
      </View>

      {/* Arrow */}
      <View style={styles.arrowContainer}>
        <Ionicons name="chevron-forward" size={16} color={TEXT_MUTED} />
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    width: 220,
    backgroundColor: CARD_BG,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    marginRight: 12,
  },
  coverImage: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#1A2332',
  },
  contentContainer: {
    flex: 1,
    marginLeft: 10,
    marginRight: 4,
  },
  communityName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
    color: TEXT_PRIMARY,
    letterSpacing: -0.1,
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 5,
  },
  memberAvatar: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: CARD_BG,
  },
  memberCount: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: TEXT_SECONDARY,
  },
  arrowContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#111827',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
