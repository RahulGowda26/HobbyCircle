// HomeCommunitiesForYouSection — Horizontally scrollable row of community cards matching reference
// Section 9: Communities for You
// Features: Real community cover, bookmark icon, full-width charcoal Join button, and member count

import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing } from '../../../theme';
import { getHobbyImageUrl } from '../../../constants/images';
import type { CommunityWithDetails } from '../../../types/community';

interface HomeCommunitiesForYouSectionProps {
  communities: CommunityWithDetails[];
  onPressCommunity: (community: CommunityWithDetails) => void;
  onJoinCommunity?: (community: CommunityWithDetails) => void;
  joiningCommunityId?: string | null;
  onPressSeeAll?: () => void;
}

export const HomeCommunitiesForYouSection = React.memo(function HomeCommunitiesForYouSection({
  communities,
  onPressCommunity,
  onJoinCommunity,
  joiningCommunityId,
}: HomeCommunitiesForYouSectionProps) {
  const [bookmarkedIds, setBookmarkedIds] = useState<Record<string, boolean>>({});

  const displayList = React.useMemo(() => {
    if (communities && communities.length > 0) {
      return communities.slice(0, 8);
    }
    return [];
  }, [communities]);

  const toggleBookmark = useCallback((id: string, e: any) => {
    e.stopPropagation?.();
    setBookmarkedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  if (displayList.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* Header Block matching screenshot */}
      <View style={styles.headerBlock}>
        <Text style={styles.sectionTitle}>Communities for You</Text>
        <Text style={styles.sectionSubtitle}>
          Join groups and be part of the community
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {displayList.map((comm) => {
          const hobbyName = comm.hobby?.name || (comm.name.toLowerCase().includes('badminton') ? 'Badminton' : comm.name.toLowerCase().includes('photo') ? 'Photography' : comm.name.toLowerCase().includes('cycl') ? 'Cycling' : 'Hiking');
          const coverUri =
            comm.cover_url?.trim() ||
            comm.avatar_url?.trim() ||
            getHobbyImageUrl(hobbyName);

          const isMember = !!comm.user_role;
          const isJoining = joiningCommunityId === comm.id;
          const isBookmarked = !!bookmarkedIds[comm.id];

          const memberText =
            comm.member_count > 999
              ? `${(comm.member_count / 1000).toFixed(1)}K members`
              : `${comm.member_count} members`;

          return (
            <TouchableOpacity
              key={comm.id}
              style={styles.card}
              onPress={() => onPressCommunity(comm)}
              activeOpacity={0.88}
            >
              {/* Cover Image Container */}
              <View style={styles.imageContainer}>
                <Image source={{ uri: coverUri }} style={styles.coverImage} />

                {/* Bookmark Button Top Right */}
                <TouchableOpacity
                  style={styles.bookmarkButton}
                  onPress={(e) => toggleBookmark(comm.id, e)}
                  activeOpacity={0.7}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Ionicons
                    name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                    size={15}
                    color="#FFFFFF"
                  />
                </TouchableOpacity>
              </View>

              {/* Info & Join Button */}
              <View style={styles.infoCol}>
                <Text style={styles.communityName} numberOfLines={2}>
                  {comm.name}
                </Text>
                <Text style={styles.memberCountText} numberOfLines={1}>
                  {memberText}
                </Text>

                {/* Full-width Join Button */}
                <TouchableOpacity
                  style={[
                    styles.joinButton,
                    isMember && styles.joinedButton,
                  ]}
                  onPress={(e) => {
                    e.stopPropagation?.();
                    if (!isMember && onJoinCommunity) {
                      onJoinCommunity(comm);
                    }
                  }}
                  disabled={isMember || isJoining}
                  activeOpacity={0.8}
                >
                  <Text style={styles.joinText}>
                    {isMember ? 'Joined' : isJoining ? '...' : 'Join'}
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing[5],
  },
  headerBlock: {
    paddingHorizontal: Spacing[4],
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8C93A0',
    marginTop: 2,
  },
  scrollContent: {
    paddingHorizontal: Spacing[4],
    gap: 12,
  },
  card: {
    width: 148,
    borderRadius: 16,
    backgroundColor: '#14171E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  imageContainer: {
    width: '100%',
    height: 98,
    backgroundColor: '#0D1117',
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  bookmarkButton: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoCol: {
    padding: 10,
    gap: 2,
  },
  communityName: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#FFFFFF',
    letterSpacing: -0.2,
    minHeight: 32,
    lineHeight: 16,
  },
  memberCountText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#8C93A0',
  },
  joinButton: {
    marginTop: 8,
    backgroundColor: '#1E232E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinedButton: {
    backgroundColor: '#161B26',
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  joinText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#FFFFFF',
  },
});
