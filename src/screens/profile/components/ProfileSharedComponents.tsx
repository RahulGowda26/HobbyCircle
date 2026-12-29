// src/screens/profile/components/ProfileSharedComponents.tsx
// FORAY — Shared Monochromatic Glass Profile Components
// Used across My Profile and Other Person's Profile with distinct screen compositions.
// Adaptive Light & Dark crystal-clear glass, natural-colour photography, zero colourful accents.

import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import { GlassSurface, useGlassTokens } from '../../../components/ui';
import { getHobbyImageUrl, getAvatarImageUrl } from '../../../constants/images';
import { getCanonicalAvatarUrl, getInitials } from '../../../utils/avatar';
import type { PostItem } from '../../../services/post.service';
import type { CommunityWithDetails } from '../../../types/community';
import type { ProfileRow } from '../../../types/database';

// ─── 1. Immersive Cover & Prominent Avatar Hero ───────────────────────────────

export interface ProfileCoverHeroProps {
  coverUrl?: string | null;
  avatarUrl?: string | null;
  displayName: string;
  topInset: number;
  onBack?: () => void;
  rightActions?: React.ReactNode;
}

export const ProfileCoverHero = React.memo(function ProfileCoverHero({
  coverUrl,
  avatarUrl,
  displayName,
  topInset,
  onBack,
  rightActions,
}: ProfileCoverHeroProps) {
  const glass = useGlassTokens();
  const [coverFailed, setCoverFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [coverUrl]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  const resolvedAvatar = useMemo(() => {
    return getCanonicalAvatarUrl({ avatar_url: avatarUrl, first_name: displayName });
  }, [avatarUrl, displayName]);

  const initials = useMemo(() => getInitials(displayName), [displayName]);
  const showCover = Boolean(coverUrl && !coverFailed);
  const showAvatar = Boolean(resolvedAvatar && !avatarFailed);

  return (
    <View style={styles.heroWrap}>
      {/* Cover Area */}
      <View style={[styles.coverBox, { backgroundColor: glass.mediaPlaceholderBg }]}>
        {showCover ? (
          <Image
            source={{ uri: coverUrl! }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onError={() => setCoverFailed(true)}
          />
        ) : (
          <LinearGradient
            colors={
              glass.isDark
                ? ['#191B20', '#111216', '#000000']
                : ['#E2E8F0', '#CBD5E1', '#F1F3F7']
            }
            style={StyleSheet.absoluteFill}
          />
        )}

        {/* Subtle bottom fade into canvas */}
        <LinearGradient
          colors={['rgba(0, 0, 0, 0.35)', 'transparent', glass.canvasBg]}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />

        {/* Floating Top Navigation */}
        <View style={[styles.topBar, { paddingTop: topInset + 8 }]}>
          {onBack ? (
            <TouchableOpacity
              onPress={onBack}
              style={styles.topCircleBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Back"
            >
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 38 }} />
          )}

          <View style={styles.topRightRow}>{rightActions}</View>
        </View>
      </View>

      {/* Prominent Portrait Avatar */}
      <View style={styles.avatarAnchor}>
        <View
          style={[
            styles.avatarFrame,
            {
              borderColor: glass.canvasBg,
              backgroundColor: glass.mediaPlaceholderBg,
            },
          ]}
        >
          {showAvatar ? (
            <Image
              source={{ uri: resolvedAvatar! }}
              style={styles.avatarImg}
              resizeMode="cover"
              onError={() => setAvatarFailed(true)}
            />
          ) : (
            <View style={styles.avatarFallback}>
              {initials ? (
                <Text style={[styles.avatarInitialsText, { color: glass.textPrimary }]}>
                  {initials}
                </Text>
              ) : (
                <Ionicons name="person-outline" size={38} color={glass.textMuted} />
              )}
            </View>
          )}
        </View>
      </View>
    </View>
  );
});

// ─── 2. Horizontal Journey Metrics ────────────────────────────────────────────

export interface JourneyMetricItem {
  key: string;
  label: string;
  value: number;
  icon: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
}

export const ProfileJourneyMetrics = React.memo(function ProfileJourneyMetrics({
  metrics,
}: {
  metrics: JourneyMetricItem[];
}) {
  const glass = useGlassTokens();

  return (
    <GlassSurface level="primary" borderRadius={18} contentStyle={styles.metricsRow}>
      {metrics.map((m, idx) => (
        <React.Fragment key={m.key}>
          <TouchableOpacity
            style={styles.metricCol}
            onPress={m.onPress}
            disabled={!m.onPress}
            activeOpacity={0.75}
          >
            <Ionicons name={m.icon} size={16} color={glass.textSecondary} />
            <Text style={[styles.metricValue, { color: glass.textPrimary }]}>
              {m.value.toLocaleString()}
            </Text>
            <Text style={[styles.metricLabel, { color: glass.textMuted }]} numberOfLines={1}>
              {m.label}
            </Text>
          </TouchableOpacity>
          {idx < metrics.length - 1 && (
            <View style={[styles.metricDivider, { backgroundColor: glass.divider }]} />
          )}
        </React.Fragment>
      ))}
    </GlassSurface>
  );
});

// ─── 3. Photographic Interest Tiles ───────────────────────────────────────────

export interface InterestTileItem {
  id: string;
  name: string;
  subtitle?: string | null;
  imageUrl?: string | null;
}

export const ProfileInterestTiles = React.memo(function ProfileInterestTiles({
  items,
  onPressItem,
}: {
  items: InterestTileItem[];
  onPressItem?: (item: InterestTileItem) => void;
}) {
  const glass = useGlassTokens();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.interestScroll}
    >
      {items.map((item) => {
        const photo = item.imageUrl || getHobbyImageUrl(item.name);
        return (
          <TouchableOpacity
            key={item.id}
            activeOpacity={0.86}
            onPress={() => onPressItem?.(item)}
            style={[
              styles.interestTile,
              {
                borderColor: glass.borderColor.primary,
                backgroundColor: glass.mediaPlaceholderBg,
              },
            ]}
          >
            <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            <LinearGradient
              colors={['transparent', 'rgba(5, 6, 8, 0.78)']}
              locations={[0.35, 1]}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.interestTextBox}>
              <Text style={styles.interestName} numberOfLines={1}>
                {item.name}
              </Text>
              {item.subtitle ? (
                <Text style={styles.interestSub} numberOfLines={1}>
                  {item.subtitle}
                </Text>
              ) : null}
            </View>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
});

// ─── 4. Photo-First Moments Grid ──────────────────────────────────────────────

export const ProfileMomentsGrid = React.memo(function ProfileMomentsGrid({
  posts,
  isLoading,
  emptyTitle = 'No moments yet',
  emptySubtitle = 'Share experiences that make your FORAY journey yours.',
  actionLabel,
  onPressAction,
  onPressPost,
}: {
  posts: PostItem[];
  isLoading?: boolean;
  emptyTitle?: string;
  emptySubtitle?: string;
  actionLabel?: string;
  onPressAction?: () => void;
  onPressPost: (post: PostItem) => void;
}) {
  const glass = useGlassTokens();
  const { width } = useWindowDimensions();
  const cols = width >= 768 ? 4 : 3;
  const gap = 8;
  const tileSize = Math.floor((width - 32 - gap * (cols - 1)) / cols);

  if (isLoading) {
    return (
      <View style={[styles.momentsGrid, { gap }]}>
        {[1, 2, 3].map((k) => (
          <GlassSurface
            key={k}
            level="secondary"
            borderRadius={12}
            style={{ width: tileSize, height: tileSize }}
          />
        ))}
      </View>
    );
  }

  if (posts.length === 0) {
    return (
      <GlassSurface level="secondary" borderRadius={16} contentStyle={styles.emptyCard}>
        <Ionicons name="images-outline" size={24} color={glass.textSecondary} />
        <Text style={[styles.emptyTitle, { color: glass.textPrimary }]}>{emptyTitle}</Text>
        <Text style={[styles.emptySub, { color: glass.textSecondary }]}>{emptySubtitle}</Text>
        {actionLabel && onPressAction && (
          <TouchableOpacity
            onPress={onPressAction}
            style={[styles.emptyBtn, { backgroundColor: glass.controlActiveBg }]}
            activeOpacity={0.85}
          >
            <Text style={[styles.emptyBtnText, { color: glass.controlActiveText }]}>
              {actionLabel}
            </Text>
          </TouchableOpacity>
        )}
      </GlassSurface>
    );
  }

  return (
    <View style={[styles.momentsGrid, { gap }]}>
      {posts.slice(0, 9).map((post) => {
        const rawPhotoUrl = post.media_url || (post as any).image_url;
        const photoUrl =
          rawPhotoUrl && typeof rawPhotoUrl === 'string' && !rawPhotoUrl.startsWith('activity://')
            ? rawPhotoUrl
            : null;
        const multiCount = Array.isArray((post as any).media_urls)
          ? (post as any).media_urls.length
          : 0;
        return (
          <TouchableOpacity
            key={post.id}
            activeOpacity={0.86}
            onPress={() => onPressPost(post)}
            style={[
              styles.momentTile,
              {
                width: tileSize,
                height: tileSize,
                backgroundColor: glass.mediaPlaceholderBg,
                borderColor: glass.borderColor.secondary,
              },
            ]}
          >
            {photoUrl ? (
              <Image source={{ uri: photoUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <View style={styles.momentTextFallback}>
                <Text
                  style={[styles.momentCaptionFallback, { color: glass.textSecondary }]}
                  numberOfLines={3}
                >
                  {post.caption || 'Moment'}
                </Text>
              </View>
            )}
            {multiCount > 1 && (
              <View style={styles.multiBadge}>
                <Ionicons name="copy-outline" size={12} color="#FFFFFF" />
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
});

// ─── 5. Community Logos Row ───────────────────────────────────────────────────

export const ProfileCommunityLogosList = React.memo(function ProfileCommunityLogosList({
  communities,
  onPressCommunity,
}: {
  communities: CommunityWithDetails[];
  onPressCommunity: (community: CommunityWithDetails) => void;
}) {
  const glass = useGlassTokens();
  const [failedIds, setFailedIds] = useState<Set<string>>(new Set());

  return (
    <View style={styles.stackList}>
      {communities.map((comm) => {
        const rawLogo = comm.avatar_url || (comm as any).logo_url || null;
        const logoUrl = rawLogo && !failedIds.has(comm.id) ? rawLogo : null;
        return (
          <GlassSurface
            key={comm.id}
            level="primary"
            borderRadius={14}
            onPress={() => onPressCommunity(comm)}
            activeOpacity={0.84}
            contentStyle={styles.commRowInner}
          >
            <GlassSurface
              level="secondary"
              borderRadius={10}
              style={[styles.commLogoWrap, { backgroundColor: glass.mediaPlaceholderBg }]}
              contentStyle={styles.commLogoInner}
            >
              {logoUrl ? (
                <Image
                  source={{ uri: logoUrl }}
                  style={styles.commLogoImg}
                  resizeMode="contain"
                  onError={() =>
                    setFailedIds((prev) => {
                      const next = new Set(prev);
                      next.add(comm.id);
                      return next;
                    })
                  }
                />
              ) : (
                <Ionicons name="people-outline" size={18} color={glass.textSecondary} />
              )}
            </GlassSurface>

            <View style={{ flex: 1 }}>
              <Text style={[styles.commName, { color: glass.textPrimary }]} numberOfLines={1}>
                {comm.name}
              </Text>
              <Text style={[styles.commMeta, { color: glass.textSecondary }]} numberOfLines={1}>
                {comm.member_count || 1} {comm.member_count === 1 ? 'member' : 'members'}
                {comm.hobby?.name ? ` · ${comm.hobby.name}` : ''}
              </Text>
            </View>

            <Ionicons name="chevron-forward" size={16} color={glass.textMuted} />
          </GlassSurface>
        );
      })}
    </View>
  );
});

// ─── 6. Connections Preview Strip ─────────────────────────────────────────────

export const ProfileConnectionsPreview = React.memo(function ProfileConnectionsPreview({
  connections,
  onPressPerson,
}: {
  connections: ProfileRow[];
  onPressPerson: (person: ProfileRow) => void;
}) {
  const glass = useGlassTokens();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.connScroll}
    >
      {connections.map((person) => {
        const name = person.first_name || 'Member';
        const avatar = person.avatar_url || getAvatarImageUrl(person.id);
        return (
          <TouchableOpacity
            key={person.id}
            onPress={() => onPressPerson(person)}
            activeOpacity={0.82}
            style={styles.connItem}
          >
            <Image
              source={{ uri: avatar }}
              style={[
                styles.connAvatar,
                {
                  backgroundColor: glass.mediaPlaceholderBg,
                  borderColor: glass.borderColor.primary,
                },
              ]}
            />
            <Text style={[styles.connName, { color: glass.textPrimary }]} numberOfLines={1}>
              {name}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  heroWrap: {
    marginBottom: 46,
  },
  coverBox: {
    width: '100%',
    height: 230,
    position: 'relative',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  topCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(5, 6, 8, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  avatarAnchor: {
    position: 'absolute',
    bottom: -40,
    left: 20,
  },
  avatarFrame: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 3.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitialsText: {
    fontSize: 32,
    fontFamily: FontFamily.bold,
    letterSpacing: 0.5,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  metricCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  metricValue: {
    fontFamily: FontFamily.extraBold,
    fontSize: 19,
    letterSpacing: -0.4,
  },
  metricLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
  },
  metricDivider: {
    width: StyleSheet.hairlineWidth,
    height: 34,
  },
  interestScroll: {
    paddingHorizontal: 16,
    gap: 10,
  },
  interestTile: {
    width: 126,
    height: 96,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'flex-end',
  },
  interestTextBox: {
    padding: 10,
  },
  interestName: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  interestSub: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: 'rgba(255,255,255,0.78)',
  },
  momentsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  momentTile: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  momentTextFallback: {
    flex: 1,
    padding: 8,
    justifyContent: 'center',
  },
  momentCaptionFallback: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    lineHeight: 15,
  },
  multiBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(5, 6, 8, 0.65)',
    borderRadius: 6,
    padding: 3,
  },
  emptyCard: {
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
  },
  emptySub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyBtn: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  emptyBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  stackList: {
    gap: 10,
  },
  commRowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
  },
  commLogoWrap: {
    width: 44,
    height: 44,
  },
  commLogoInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  commLogoImg: {
    width: '100%',
    height: '100%',
  },
  commName: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  commMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
  connScroll: {
    paddingHorizontal: 16,
    gap: 14,
  },
  connItem: {
    width: 68,
    alignItems: 'center',
    gap: 6,
  },
  connAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: StyleSheet.hairlineWidth,
  },
  connName: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    textAlign: 'center',
  },
});
