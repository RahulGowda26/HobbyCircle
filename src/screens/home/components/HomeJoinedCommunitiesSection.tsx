// src/screens/home/components/HomeJoinedCommunitiesSection.tsx
// FORAY — My Communities: Editorial Lifestyle Horizontal Showcase
// Features:
// - Preserves genuine uploaded community logos first (e.g. Weekend Sports Society)
// - Falls back to cover image or relevant hobby photography when no logo is uploaded (e.g. Batminton)
// - Graceful neutral initials fallback only when no image resolves or loads
// - Warm ivory typography (#F5F0E8), champagne gold actions (#C9A96E), muted grey counts (#8E8A84)
// - Compact inline empty state (zero large grey boxes)

import React, { useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import type { CommunityWithDetails } from '../../../types/community';
import { JoinedCommunitiesGridSkeleton } from './HomeSkeleton';
import { getHobbyImageUrl } from '../../../constants/images';

const IVORY = '#F5F0E8';
const CHAMPAGNE = '#C9A96E';
const MUTED = '#8E8A84';
const CHARCOAL = '#111214';
const HAIRLINE = 'rgba(245, 240, 232, 0.10)';

export interface HomeJoinedCommunitiesSectionProps {
  title?: string;
  communities: CommunityWithDetails[];
  isLoading?: boolean;
  joiningCommunityId?: string | null;
  upcomingActivityCounts?: Record<string, number>;
  onPressCommunity: (community: CommunityWithDetails) => void;
  onExploreCommunities?: () => void;
  onPressSeeAll?: () => void;
  onJoinCommunity?: (community: CommunityWithDetails) => void;
}

function formatMemberCount(count?: number | null): string {
  const n = count && count > 0 ? count : 1;
  if (n >= 1000) {
    const k = (n / 1000).toFixed(1).replace(/\.0$/, '');
    return `${k}k members`;
  }
  return `${n} ${n === 1 ? 'member' : 'members'}`;
}

/**
 * Resolves the canonical community logo matching CommunityDetailScreen logic.
 * Explicitly rejects cover/banner images so legitimate uploaded logos take precedence.
 */
function getCanonicalCommunityLogo(comm: CommunityWithDetails | null): string | null {
  if (!comm) return null;
  const raw = comm.avatar_url || (comm as any).logo_url || (comm as any).image_url;
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Resolves the best authentic visual for the community card:
 * 1. Genuine uploaded community logo
 * 2. Uploaded community cover photograph
 * 3. Canonical hobby photography matching the community's hobby or name
 */
function resolveCommunityVisualUrl(comm: CommunityWithDetails | null): string | null {
  if (!comm) return null;
  const uploadedLogo = getCanonicalCommunityLogo(comm);
  if (uploadedLogo) return uploadedLogo;

  const cover = comm.cover_url?.trim();
  if (cover && (cover.startsWith('http://') || cover.startsWith('https://'))) {
    return cover;
  }

  return getHobbyImageUrl(comm.hobby?.name || comm.name, comm.name);
}

function getCommunityInitials(name?: string): string {
  if (!name || !name.trim()) return 'FC';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export const HomeJoinedCommunitiesSection = React.memo(
  function HomeJoinedCommunitiesSection({
    title = 'My Communities',
    communities = [],
    isLoading = false,
    onPressCommunity,
    onExploreCommunities,
    onPressSeeAll,
  }: HomeJoinedCommunitiesSectionProps) {
    const [failedLogoIds, setFailedLogoIds] = useState<Set<string>>(new Set());

    const handleLogoError = useCallback((commId: string) => {
      setFailedLogoIds((prev) => {
        if (prev.has(commId)) return prev;
        const next = new Set(prev);
        next.add(commId);
        return next;
      });
    }, []);

    const displayCommunities = useMemo(() => {
      if (!communities || communities.length === 0) return [];
      return communities.map((comm) => {
        const hasUploadedLogo = Boolean(getCanonicalCommunityLogo(comm));
        const resolvedUrl = resolveCommunityVisualUrl(comm);
        const logoUrl = resolvedUrl && !failedLogoIds.has(comm.id) ? resolvedUrl : null;
        return {
          raw: comm,
          id: comm.id,
          name: comm.name || 'Community',
          logoUrl,
          hasUploadedLogo,
          initials: getCommunityInitials(comm.name),
          memberCountText: formatMemberCount(comm.member_count),
        };
      });
    }, [communities, failedLogoIds]);

    return (
      <View style={styles.container}>
        {/* Section Header */}
        <View style={styles.headerRow}>
          <Text style={styles.sectionTitle} numberOfLines={1}>
            {title}
          </Text>
          {onPressSeeAll && communities.length > 0 && (
            <TouchableOpacity
              onPress={onPressSeeAll}
              activeOpacity={0.75}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="View all communities"
            >
              <Text style={styles.seeAllText}>View all →</Text>
            </TouchableOpacity>
          )}
        </View>

        {isLoading && displayCommunities.length === 0 ? (
          <JoinedCommunitiesGridSkeleton />
        ) : displayCommunities.length === 0 ? (
          <View style={styles.spaciousEmptyWrap}>
            <View style={styles.spaciousIconBadge}>
              <Ionicons name="people-outline" size={28} color="#E5E7EB" />
            </View>
            <Text style={styles.spaciousEmptyTitle}>Your people are out there.</Text>
            <Text style={styles.spaciousEmptySubtitle}>
              From sports and photography to music and travel, discover communities built around what you love.
            </Text>
            {onExploreCommunities && (
              <TouchableOpacity
                style={styles.spaciousOutlineBtn}
                onPress={onExploreCommunities}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Explore Communities"
              >
                <Text style={styles.spaciousOutlineBtnText}>Explore Communities →</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalScrollContent}
          >
            {displayCommunities.map((comm) => (
              <TouchableOpacity
                key={comm.id}
                style={styles.communityItem}
                onPress={() => onPressCommunity(comm.raw)}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel={`${comm.name}, ${comm.memberCountText}`}
              >
                <View style={styles.logoContainer}>
                  {comm.logoUrl ? (
                    <Image
                      source={{ uri: comm.logoUrl }}
                      style={styles.logoImage}
                      resizeMode="cover"
                      onError={() => handleLogoError(comm.id)}
                    />
                  ) : (
                    <View style={styles.initialsFallback}>
                      <Text style={styles.initialsText}>{comm.initials}</Text>
                    </View>
                  )}
                </View>

                <Text style={styles.communityName} numberOfLines={2}>
                  {comm.name}
                </Text>

                <Text style={styles.memberCountText} numberOfLines={1}>
                  {comm.memberCountText}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>
    );
  }
);

const LOGO_SIZE = 82;

const styles = StyleSheet.create({
  container: {
    paddingTop: 18,
    paddingBottom: 6,
  },
  spaciousEmptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
    gap: 12,
  },
  spaciousIconBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#14161A',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  spaciousEmptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#F3F4F6',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  spaciousEmptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: '#9CA3AF',
    textAlign: 'center',
    maxWidth: 310,
  },
  spaciousOutlineBtn: {
    marginTop: 6,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: '#121418',
  },
  spaciousOutlineBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#F3F4F6',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 19,
    letterSpacing: -0.3,
    color: IVORY,
    flex: 1,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: CHAMPAGNE,
  },
  horizontalScrollContent: {
    paddingHorizontal: 20,
    gap: 14,
  },
  communityItem: {
    width: LOGO_SIZE + 8,
    alignItems: 'flex-start',
  },
  logoContainer: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: 16,
    backgroundColor: CHARCOAL,
    borderWidth: 1,
    borderColor: HAIRLINE,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  initialsFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CHARCOAL,
  },
  initialsText: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    color: IVORY,
    letterSpacing: 0.5,
  },
  communityName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    lineHeight: 17,
    color: IVORY,
    marginTop: 8,
    width: '100%',
  },
  memberCountText: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: MUTED,
    marginTop: 2,
    width: '100%',
  },
  emptyContainer: {
    marginHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: HAIRLINE,
    gap: 10,
  },
  emptyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: CHARCOAL,
    borderWidth: 1,
    borderColor: HAIRLINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCopy: {
    flex: 1,
    gap: 2,
  },
  emptyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
    color: IVORY,
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: MUTED,
    lineHeight: 17,
  },
  emptyCta: {
    alignSelf: 'flex-start',
    paddingLeft: 50,
    paddingVertical: 2,
  },
  emptyCtaText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: CHAMPAGNE,
  },
});

export default HomeJoinedCommunitiesSection;
