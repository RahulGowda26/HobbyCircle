import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, Spacing, Radii } from '../../../theme';
import { SectionHeader } from '../../../components/ui';
import type { CommunityWithDetails } from '../../../types/community';
import { getHobbyImageUrl } from '../../../constants/images';

interface HomeCommunitiesSectionProps {
  communities: CommunityWithDetails[];
  onPressCommunity: (community: CommunityWithDetails) => void;
  onPressExplore: () => void;
  onCreateCommunity?: () => void;
}

export const HomeCommunitiesSection = React.memo(function HomeCommunitiesSection({
  communities,
  onPressCommunity,
  onPressExplore,
  onCreateCommunity,
}: HomeCommunitiesSectionProps) {
  // Show empty state card with CTA to create community rather than disappearing
  if (!communities || communities.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.headerContainer}>
          <SectionHeader
            title="Communities"
            actionText="Explore →"
            onAction={onPressExplore}
          />
        </View>

        <View style={styles.emptyContainer}>
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="people-circle-outline" size={26} color={Colors.brand.primary} />
            </View>
            <Text style={styles.emptyTitle}>Build or join your circle</Text>
            <Text style={styles.emptySubtitle}>
              Connect with local clubs, participate in exclusive meetups, and grow together.
            </Text>
            <View style={styles.emptyButtonsRow}>
              {onCreateCommunity && (
                <TouchableOpacity
                  style={styles.emptyPrimaryBtn}
                  onPress={onCreateCommunity}
                  activeOpacity={0.8}
                >
                  <Ionicons name="add" size={16} color="#FFFFFF" style={{ marginRight: 4 }} />
                  <Text style={styles.emptyPrimaryBtnText}>Create Community</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.emptySecondaryBtn}
                onPress={onPressExplore}
                activeOpacity={0.7}
              >
                <Text style={styles.emptySecondaryBtnText}>Explore Circles</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    );
  }

  // Show up to 4 communities in horizontal rail
  const displayCommunities = communities.slice(0, 4);

  return (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <SectionHeader
          title="Communities"
          actionText="See all →"
          onAction={onPressExplore}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {displayCommunities.map((comm) => {
          const hobby = comm.hobby?.name || 'Running';
          const imageUri =
            comm.avatar_url ||
            comm.cover_url ||
            getHobbyImageUrl(hobby);

          return (
            <TouchableOpacity
              key={comm.id}
              style={styles.communityCard}
              onPress={() => onPressCommunity(comm)}
              activeOpacity={0.88}
            >
              <View style={styles.imageWrapper}>
                <Image source={{ uri: imageUri }} style={styles.cardImage} />
                <View style={styles.hobbyBadge}>
                  <Text style={styles.hobbyBadgeText}>{hobby.toUpperCase()}</Text>
                </View>
              </View>

              <View style={styles.infoCol}>
                <Text style={styles.communityName} numberOfLines={1}>
                  {comm.name}
                </Text>
                <Text style={styles.metaText} numberOfLines={1}>
                  👥 {comm.member_count} {comm.member_count === 1 ? 'member' : 'members'}
                </Text>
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
    marginBottom: Spacing[4],
  },
  headerContainer: {
    paddingHorizontal: Spacing[5],
  },
  scrollContent: {
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[1],
    gap: Spacing[3],
  },
  communityCard: {
    width: 190,
    backgroundColor: '#12141C',
    borderRadius: Radii.lg, // 16px
    borderWidth: 1,
    borderColor: '#1E2330',
    overflow: 'hidden',
  },
  imageWrapper: {
    width: '100%',
    height: 112,
    position: 'relative',
    backgroundColor: '#101722',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  hobbyBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 4,
  },
  hobbyBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#10B981',
    letterSpacing: 0.4,
  },
  infoCol: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 3,
  },
  communityName: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    lineHeight: 19,
    color: '#FFFFFF',
  },
  metaText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#94A3B8',
  },
  emptyContainer: {
    paddingHorizontal: Spacing[4],
  },
  emptyCard: {
    backgroundColor: '#0C111A',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2,
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  emptyButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emptyPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyPrimaryBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#050505',
    fontWeight: '700',
  },
  emptySecondaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  emptySecondaryBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#FFFFFF',
  },
});
