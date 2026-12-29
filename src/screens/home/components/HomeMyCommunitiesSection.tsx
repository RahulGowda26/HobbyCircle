// src/screens/home/components/HomeMyCommunitiesSection.tsx
// FORAY Home Screen — Section 05: MY COMMUNITIES
// Logo-first editorial directory. Unconventional alternating proportions.

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, useAppTheme } from '../../../theme';
import type { CommunityWithDetails } from '../../../types/community';

export interface HomeMyCommunitiesSectionProps {
  communities: CommunityWithDetails[];
  isLoading?: boolean;
  joiningCommunityId?: string | null;
  onPressCommunity: (community: CommunityWithDetails) => void;
  onPressSeeAll: () => void;
  onExploreCommunities: () => void;
}

// Logo sizes alternating: 60, 72, 56, 60, 72, 56 …
const LOGO_SIZES = [60, 72, 56];

function getLogoUrl(comm: CommunityWithDetails): string | null {
  const avatar = comm.avatar_url || (comm as any).logo_url;
  if (!avatar || typeof avatar !== 'string') return null;
  const trimmed = avatar.trim();
  if (!trimmed) return null;
  if (trimmed.includes('cover') || trimmed.includes('banner') || trimmed.includes('hero')) {
    return null;
  }
  return trimmed;
}

function getCategoryIcon(comm: CommunityWithDetails): keyof typeof Ionicons.glyphMap {
  const text = `${comm.name || ''} ${(comm as any).hobby_name || ''} ${(comm as any).category || ''}`.toLowerCase();
  if (text.includes('badminton') || text.includes('tennis')) return 'tennisball-outline';
  if (text.includes('football') || text.includes('soccer')) return 'football-outline';
  if (text.includes('basketball')) return 'basketball-outline';
  if (text.includes('cricket')) return 'baseball-outline';
  if (text.includes('run') || text.includes('marathon')) return 'walk-outline';
  if (text.includes('cycle') || text.includes('bike')) return 'bicycle-outline';
  if (text.includes('music') || text.includes('band')) return 'musical-notes-outline';
  if (text.includes('art') || text.includes('paint') || text.includes('sketch')) return 'color-palette-outline';
  if (text.includes('photo') || text.includes('camera')) return 'camera-outline';
  if (text.includes('book') || text.includes('read')) return 'book-outline';
  if (text.includes('hike') || text.includes('outdoor')) return 'compass-outline';
  if (text.includes('swim')) return 'water-outline';
  if (text.includes('yoga') || text.includes('fitness') || text.includes('gym')) return 'fitness-outline';
  if (text.includes('coffee') || text.includes('cafe')) return 'cafe-outline';
  if (text.includes('tech') || text.includes('code')) return 'code-slash-outline';
  if (text.includes('game') || text.includes('chess')) return 'dice-outline';
  return 'people-outline';
}

interface CommunityLogoItemProps {
  community: CommunityWithDetails;
  size: number;
  onPress: () => void;
  isJoining?: boolean;
  colors: any;
  isDark: boolean;
}

function CommunityLogoItem({ community, size, onPress, isJoining, colors, isDark }: CommunityLogoItemProps) {
  const logoUrl = getLogoUrl(community);
  const icon = getCategoryIcon(community);

  const containerStyle = {
    width: size + 8,
    alignItems: 'center' as const,
    marginRight: size === 72 ? 16 : size === 60 ? 12 : 10,
  };

  const logoContainerStyle = {
    width: size,
    height: size,
    borderRadius: size * 0.22,
    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
    borderWidth: 1,
    borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    overflow: 'hidden' as const,
  };

  return (
    <TouchableOpacity activeOpacity={0.75} onPress={onPress} style={containerStyle}>
      <View style={logoContainerStyle}>
        {isJoining ? (
          <ActivityIndicator size="small" color={isDark ? '#E8826A' : '#C0634A'} />
        ) : logoUrl ? (
          <Image
            source={{ uri: logoUrl }}
            style={{ width: size, height: size }}
            resizeMode="cover"
          />
        ) : (
          <Ionicons
            name={icon}
            size={size * 0.42}
            color={isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.3)'}
          />
        )}
      </View>
      <Text
        numberOfLines={2}
        style={[
          styles.communityName,
          {
            color: isDark ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.7)',
            width: size + 8,
            marginTop: size === 72 ? 8 : 6,
            fontSize: size === 72 ? 11 : size === 60 ? 10 : 9.5,
          },
        ]}
      >
        {community.name}
      </Text>
    </TouchableOpacity>
  );
}

export const HomeMyCommunitiesSection = React.memo(function HomeMyCommunitiesSection({
  communities = [],
  isLoading = false,
  joiningCommunityId,
  onPressCommunity,
  onPressSeeAll,
  onExploreCommunities,
}: HomeMyCommunitiesSectionProps) {
  const { colors, isDark } = useAppTheme();

  const bgColor = isDark ? colors.bg || '#0A0A0A' : colors.bg || '#FAF8F3';
  const textPrimary = isDark ? '#F5F0E8' : '#1A1A1A';
  const textMuted = isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.3)';
  const ruleLine = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: bgColor }]}>
        <SectionHeader textPrimary={textPrimary} textMuted={textMuted} ruleLine={ruleLine} onPressSeeAll={onPressSeeAll} />
        <View style={styles.loadingRow}>
          {[60, 72, 56].map((size, i) => (
            <View
              key={i}
              style={[
                styles.shimmerBlock,
                {
                  width: size,
                  height: size,
                  borderRadius: size * 0.22,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                  marginRight: i === 1 ? 16 : 12,
                },
              ]}
            />
          ))}
        </View>
      </View>
    );
  }

  if (communities.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: bgColor }]}>
        <SectionHeader textPrimary={textPrimary} textMuted={textMuted} ruleLine={ruleLine} onPressSeeAll={onPressSeeAll} />
        <TouchableOpacity activeOpacity={0.7} onPress={onExploreCommunities} style={styles.emptyState}>
          <Text style={[styles.emptyText, { color: textMuted, fontFamily: FontFamily.regular }]}>
            No communities yet.{' '}
          </Text>
          <Text style={[styles.emptyLink, { color: isDark ? '#E8826A' : '#C0634A', fontFamily: FontFamily.semiBold }]}>
            Explore →
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      <SectionHeader textPrimary={textPrimary} textMuted={textMuted} ruleLine={ruleLine} onPressSeeAll={onPressSeeAll} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {communities.map((comm, idx) => {
          const size = LOGO_SIZES[idx % LOGO_SIZES.length];
          return (
            <CommunityLogoItem
              key={comm.id}
              community={comm}
              size={size}
              onPress={() => onPressCommunity(comm)}
              isJoining={joiningCommunityId === comm.id}
              colors={colors}
              isDark={isDark}
            />
          );
        })}
        {/* See All ghost tile */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onPressSeeAll}
          style={[
            styles.seeAllTile,
            {
              borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)',
            },
          ]}
        >
          <Ionicons name="arrow-forward" size={18} color={isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.3)'} />
          <Text style={[styles.seeAllLabel, { color: textMuted, fontFamily: FontFamily.medium }]}>ALL</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
});

function SectionHeader({
  textPrimary,
  textMuted,
  ruleLine,
  onPressSeeAll,
}: {
  textPrimary: string;
  textMuted: string;
  ruleLine: string;
  onPressSeeAll: () => void;
}) {
  return (
    <View style={styles.headerRow}>
      <View style={styles.headerLeft}>
        <Text style={[styles.sectionNumber, { color: textMuted, fontFamily: FontFamily.medium }]}>05 /</Text>
        <Text style={[styles.sectionTitle, { color: textPrimary, fontFamily: FontFamily.bold }]}>
          COMMUNITIES
        </Text>
      </View>
      <TouchableOpacity activeOpacity={0.7} onPress={onPressSeeAll}>
        <Text style={[styles.seeAllText, { color: textMuted, fontFamily: FontFamily.medium }]}>See All →</Text>
      </TouchableOpacity>
      <View style={[styles.headerRule, { backgroundColor: ruleLine }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 28,
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    paddingHorizontal: 20,
    marginBottom: 18,
    gap: 6,
    position: 'relative',
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  sectionNumber: {
    fontSize: 11,
    letterSpacing: 1,
  },
  sectionTitle: {
    fontSize: 15,
    letterSpacing: 2,
  },
  seeAllText: {
    fontSize: 11,
    letterSpacing: 0.5,
  },
  headerRule: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: -6,
    height: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    alignItems: 'flex-end',
  },
  communityName: {
    textAlign: 'center',
    letterSpacing: 0.1,
    lineHeight: 13,
  },
  loadingRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 8,
    alignItems: 'flex-end',
  },
  shimmerBlock: {
    opacity: 0.5,
  },
  emptyState: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 4,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
  },
  emptyLink: {
    fontSize: 13,
  },
  seeAllTile: {
    width: 48,
    height: 60,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 2,
    marginLeft: 4,
  },
  seeAllLabel: {
    fontSize: 9,
    letterSpacing: 1,
    marginTop: 2,
  },
});
