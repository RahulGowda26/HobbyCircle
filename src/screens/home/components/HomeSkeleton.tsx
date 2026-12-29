import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  View,
  ScrollView,
  useWindowDimensions,
  type ViewProps,
} from 'react-native';
import { GlassSurface, useGlassTokens, type GlassPaletteTokens } from '../../../components/ui';

const HORIZONTAL_PADDING = 16;
const CARD_PADDING = 20;

interface BoneProps {
  style?: any;
  pulseOpacity: Animated.Value;
  reduceMotion: boolean;
  glass: GlassPaletteTokens;
}

function Bone({ style, pulseOpacity, reduceMotion, glass }: BoneProps) {
  const boneColors = {
    backgroundColor: glass.skeletonBone,
    borderColor: glass.skeletonBorder,
    borderWidth: StyleSheet.hairlineWidth,
  };
  if (reduceMotion) {
    return <View style={[boneColors, styles.boneStatic, style]} />;
  }
  return <Animated.View style={[boneColors, { opacity: pulseOpacity }, style]} />;
}

function useSkeletonPulse() {
  const [reduceMotion, setReduceMotion] = useState(false);
  const pulseOpacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        setReduceMotion(Boolean(enabled));
      }
    );

    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      pulseOpacity.setValue(0.68);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseOpacity, {
          toValue: 0.86,
          duration: 1150,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseOpacity, {
          toValue: 0.44,
          duration: 1150,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [pulseOpacity, reduceMotion]);

  return { pulseOpacity, reduceMotion };
}

function SkeletonSectionHeader({
  titleWidth,
  actionWidth = 64,
  pulseOpacity,
  reduceMotion,
  glass,
  paddingHorizontal = CARD_PADDING,
}: {
  titleWidth: number;
  actionWidth?: number;
  pulseOpacity: Animated.Value;
  reduceMotion: boolean;
  glass: GlassPaletteTokens;
  paddingHorizontal?: number;
}) {
  return (
    <View style={[styles.sectionHeaderRow, { paddingHorizontal }]}>
      <Bone
        style={[styles.sectionTitleBone, { width: titleWidth }]}
        pulseOpacity={pulseOpacity}
        reduceMotion={reduceMotion}
        glass={glass}
      />
      <Bone
        style={[styles.sectionActionBone, { width: actionWidth }]}
        pulseOpacity={pulseOpacity}
        reduceMotion={reduceMotion}
        glass={glass}
      />
    </View>
  );
}

/**
 * Adaptive glass placeholder matching My Communities horizontal logo-first layout.
 */
export function JoinedCommunitiesGridSkeleton() {
  const glass = useGlassTokens();
  const { pulseOpacity, reduceMotion } = useSkeletonPulse();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.communityHorizontalScroll}
    >
      {[0, 1, 2, 3, 4].map((idx) => (
        <View key={`comm-skel-${idx}`} style={styles.communityHorizontalItem}>
          <Bone
            style={styles.communityLogoBone}
            pulseOpacity={pulseOpacity}
            reduceMotion={reduceMotion}
            glass={glass}
          />
          <Bone
            style={styles.communityNameBone}
            pulseOpacity={pulseOpacity}
            reduceMotion={reduceMotion}
            glass={glass}
          />
          <Bone
            style={styles.communityMetaBone}
            pulseOpacity={pulseOpacity}
            reduceMotion={reduceMotion}
            glass={glass}
          />
        </View>
      ))}
    </ScrollView>
  );
}

/**
 * Adaptive glass placeholder matching the timeline rows inside My Activities.
 */
export function MyActivitiesListSkeleton() {
  const glass = useGlassTokens();
  const { pulseOpacity, reduceMotion } = useSkeletonPulse();
  return (
    <View style={styles.timelineList}>
      {[0, 1].map((idx) => (
        <View key={`act-skel-${idx}`} style={styles.timelineRow}>
          <View style={styles.railCol}>
            <Bone
              style={styles.railMonthBone}
              pulseOpacity={pulseOpacity}
              reduceMotion={reduceMotion}
              glass={glass}
            />
            <Bone
              style={styles.railDayBone}
              pulseOpacity={pulseOpacity}
              reduceMotion={reduceMotion}
              glass={glass}
            />
            {idx === 0 && <View style={[styles.railLine, { backgroundColor: glass.divider }]} />}
          </View>
          <GlassSurface
            level="primary"
            borderRadius={14}
            style={styles.activityCardOuter}
            contentStyle={styles.activityCardInner}
          >
            <Bone
              style={styles.activityThumbBone}
              pulseOpacity={pulseOpacity}
              reduceMotion={reduceMotion}
              glass={glass}
            />
            <View style={styles.activityBody}>
              <View style={styles.activityTopLine}>
                <Bone
                  style={styles.activityPillBone}
                  pulseOpacity={pulseOpacity}
                  reduceMotion={reduceMotion}
                  glass={glass}
                />
                <Bone
                  style={styles.activityHobbyBone}
                  pulseOpacity={pulseOpacity}
                  reduceMotion={reduceMotion}
                  glass={glass}
                />
              </View>
              <Bone
                style={styles.activityTitleBone}
                pulseOpacity={pulseOpacity}
                reduceMotion={reduceMotion}
                glass={glass}
              />
              <Bone
                style={styles.activityMetaBone}
                pulseOpacity={pulseOpacity}
                reduceMotion={reduceMotion}
                glass={glass}
              />
            </View>
          </GlassSurface>
        </View>
      ))}
    </View>
  );
}

/**
 * Full-screen adaptive glass Home skeleton mirroring the exact 6-section FORAY Home layout:
 * Header -> Track Activity -> My Activities (Attending | Saved | Past) -> Community Updates -> Friend Circle -> My Communities.
 */
export function HomeSkeleton({ onLayout }: { onLayout?: ViewProps['onLayout'] }) {
  const glass = useGlassTokens();
  const { width } = useWindowDimensions();
  const { pulseOpacity, reduceMotion } = useSkeletonPulse();
  const updateCardWidth = Math.max(250, Math.round(width * 0.78));

  return (
    <View onLayout={onLayout} style={styles.root} accessibilityLabel="Loading home screen">
      {/* 1. Home Header + Location + Search Bar */}
      <View style={styles.headerContainer}>
        <View style={styles.headerTopRow}>
          <View style={styles.brandCol}>
            <View style={styles.brandSkeletonRow}>
              <Bone
                style={styles.emblemBone}
                pulseOpacity={pulseOpacity}
                reduceMotion={reduceMotion}
                glass={glass}
              />
              <Bone
                style={styles.wordmarkBone}
                pulseOpacity={pulseOpacity}
                reduceMotion={reduceMotion}
                glass={glass}
              />
            </View>
            <Bone
              style={styles.locationBone}
              pulseOpacity={pulseOpacity}
              reduceMotion={reduceMotion}
              glass={glass}
            />
          </View>
          <View style={styles.headerActions}>
            <GlassSurface level="control" borderRadius={20} style={styles.iconCircleOuter}>
              <Bone
                style={styles.iconCircleBone}
                pulseOpacity={pulseOpacity}
                reduceMotion={reduceMotion}
                glass={glass}
              />
            </GlassSurface>
            <GlassSurface level="control" borderRadius={20} style={styles.iconCircleOuter}>
              <Bone
                style={styles.iconCircleBone}
                pulseOpacity={pulseOpacity}
                reduceMotion={reduceMotion}
                glass={glass}
              />
            </GlassSurface>
          </View>
        </View>
        <GlassSurface level="control" borderRadius={24} style={styles.searchBarSkeleton}>
          <Bone
            style={styles.searchPlaceholderBone}
            pulseOpacity={pulseOpacity}
            reduceMotion={reduceMotion}
            glass={glass}
          />
        </GlassSurface>
      </View>

      {/* 2. Featured Activity Grid */}
      <View style={styles.trackSection}>
        <View style={styles.bentoTopRow}>
          <GlassSurface level="primary" borderRadius={20} style={styles.bentoHeroOuter} contentStyle={styles.bentoHeroInner}>
            <Bone
              style={styles.bentoHeroArtBone}
              pulseOpacity={pulseOpacity}
              reduceMotion={reduceMotion}
              glass={glass}
            />
            <Bone
              style={styles.bentoTitleBone}
              pulseOpacity={pulseOpacity}
              reduceMotion={reduceMotion}
              glass={glass}
            />
          </GlassSurface>
          <View style={styles.bentoRightStack}>
            <GlassSurface level="primary" borderRadius={20} style={styles.bentoSmallOuter} contentStyle={styles.bentoSmallInner}>
              <Bone
                style={styles.bentoSmallTitleBone}
                pulseOpacity={pulseOpacity}
                reduceMotion={reduceMotion}
                glass={glass}
              />
            </GlassSurface>
            <GlassSurface level="primary" borderRadius={20} style={styles.bentoSmallOuter} contentStyle={styles.bentoSmallInner}>
              <Bone
                style={styles.bentoSmallTitleBone}
                pulseOpacity={pulseOpacity}
                reduceMotion={reduceMotion}
                glass={glass}
              />
            </GlassSurface>
          </View>
        </View>
        <View style={styles.bentoBottomRow}>
          <GlassSurface level="primary" borderRadius={20} style={styles.bentoBottomLeftOuter} contentStyle={styles.bentoBottomInner}>
            <Bone
              style={styles.bentoTitleBone}
              pulseOpacity={pulseOpacity}
              reduceMotion={reduceMotion}
              glass={glass}
            />
          </GlassSurface>
          <GlassSurface level="primary" borderRadius={20} style={styles.bentoBottomRightOuter} contentStyle={styles.bentoBottomInner}>
            <Bone
              style={styles.bentoTitleBone}
              pulseOpacity={pulseOpacity}
              reduceMotion={reduceMotion}
              glass={glass}
            />
          </GlassSurface>
        </View>
      </View>

      {/* 3. My Activities (3 tabs: Attending | Saved | Past) */}
      <View style={styles.activitiesSection}>
        <SkeletonSectionHeader
          titleWidth={114}
          actionWidth={62}
          paddingHorizontal={0}
          pulseOpacity={pulseOpacity}
          reduceMotion={reduceMotion}
          glass={glass}
        />
        <GlassSurface
          level="control"
          borderRadius={12}
          style={styles.segmentedBarOuter}
          contentStyle={styles.segmentedBarInner}
        >
          <Bone
            style={styles.segmentActiveBone}
            pulseOpacity={pulseOpacity}
            reduceMotion={reduceMotion}
            glass={glass}
          />
          <View style={styles.segmentInactiveSpacer} />
          <View style={styles.segmentInactiveSpacer} />
        </GlassSurface>
        <MyActivitiesListSkeleton />
      </View>

      {/* 4. Community Updates (Filter Pills + Glass Editorial Cards) */}
      <View style={styles.updatesSection}>
        <SkeletonSectionHeader
          titleWidth={168}
          actionWidth={56}
          pulseOpacity={pulseOpacity}
          reduceMotion={reduceMotion}
          glass={glass}
        />
        <View style={styles.filterPillsRow}>
          {[54, 72, 86, 62].map((pillW, idx) => (
            <GlassSurface key={`pill-${idx}`} level="control" borderRadius={999}>
              <Bone
                style={[styles.filterPillBone, { width: pillW }]}
                pulseOpacity={pulseOpacity}
                reduceMotion={reduceMotion}
                glass={glass}
              />
            </GlassSurface>
          ))}
        </View>
        <View style={styles.horizontalViewport}>
          {[0, 1].map((idx) => (
            <GlassSurface
              key={`update-card-${idx}`}
              level="primary"
              borderRadius={16}
              style={{ width: updateCardWidth }}
              contentStyle={styles.updateCardInner}
            >
              <View style={styles.updateAuthorRow}>
                <Bone
                  style={styles.updateAvatarBone}
                  pulseOpacity={pulseOpacity}
                  reduceMotion={reduceMotion}
                  glass={glass}
                />
                <View style={styles.updateAuthorMeta}>
                  <Bone
                    style={styles.updateCommunityBone}
                    pulseOpacity={pulseOpacity}
                    reduceMotion={reduceMotion}
                    glass={glass}
                  />
                  <Bone
                    style={styles.updateTimeBone}
                    pulseOpacity={pulseOpacity}
                    reduceMotion={reduceMotion}
                    glass={glass}
                  />
                </View>
                <Bone
                  style={styles.updateTypeBadgeBone}
                  pulseOpacity={pulseOpacity}
                  reduceMotion={reduceMotion}
                  glass={glass}
                />
              </View>
              <Bone
                style={styles.updateTitleBone}
                pulseOpacity={pulseOpacity}
                reduceMotion={reduceMotion}
                glass={glass}
              />
              <Bone
                style={styles.updateBodyBone}
                pulseOpacity={pulseOpacity}
                reduceMotion={reduceMotion}
                glass={glass}
              />
              <Bone
                style={styles.updateBodyShortBone}
                pulseOpacity={pulseOpacity}
                reduceMotion={reduceMotion}
                glass={glass}
              />
            </GlassSurface>
          ))}
        </View>
      </View>

      {/* 5. Friend Circle */}
      <View style={styles.circleSection}>
        <SkeletonSectionHeader
          titleWidth={112}
          actionWidth={68}
          paddingHorizontal={0}
          pulseOpacity={pulseOpacity}
          reduceMotion={reduceMotion}
          glass={glass}
        />
        <View style={styles.friendsStrip}>
          {[0, 1, 2, 3].map((idx) => (
            <View key={`fc-chip-${idx}`} style={styles.friendChip}>
              <Bone
                style={styles.circleAvatarBone}
                pulseOpacity={pulseOpacity}
                reduceMotion={reduceMotion}
                glass={glass}
              />
              <Bone
                style={styles.friendNameBone}
                pulseOpacity={pulseOpacity}
                reduceMotion={reduceMotion}
                glass={glass}
              />
            </View>
          ))}
        </View>
        <GlassSurface level="primary" borderRadius={16} contentStyle={styles.circleCardInner}>
          <View style={styles.circleTopRow}>
            <Bone
              style={styles.circleSmallAvatarBone}
              pulseOpacity={pulseOpacity}
              reduceMotion={reduceMotion}
              glass={glass}
            />
            <Bone
              style={styles.circleWhoBone}
              pulseOpacity={pulseOpacity}
              reduceMotion={reduceMotion}
              glass={glass}
            />
            <Bone
              style={styles.circleTagBone}
              pulseOpacity={pulseOpacity}
              reduceMotion={reduceMotion}
              glass={glass}
            />
          </View>
          <Bone
            style={styles.circleTitleBone}
            pulseOpacity={pulseOpacity}
            reduceMotion={reduceMotion}
            glass={glass}
          />
          <Bone
            style={styles.circleSubBone}
            pulseOpacity={pulseOpacity}
            reduceMotion={reduceMotion}
            glass={glass}
          />
        </GlassSurface>
      </View>

      {/* 6. My Communities (2-Column Grid) */}
      <View style={styles.communitiesSection}>
        <SkeletonSectionHeader
          titleWidth={138}
          actionWidth={68}
          paddingHorizontal={0}
          pulseOpacity={pulseOpacity}
          reduceMotion={reduceMotion}
          glass={glass}
        />
        <JoinedCommunitiesGridSkeleton />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: 'transparent',
    paddingBottom: 28,
  },
  boneStatic: {
    opacity: 0.68,
  },

  // 1. Header & Search
  headerContainer: {
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingTop: 8,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandCol: {
    flex: 1,
    gap: 6,
    paddingRight: 12,
  },
  brandSkeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emblemBone: {
    width: 30,
    height: 30,
    borderRadius: 8,
  },
  wordmarkBone: {
    width: 96,
    height: 20,
    borderRadius: 6,
  },
  locationBone: {
    width: 112,
    height: 14,
    borderRadius: 5,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircleOuter: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleBone: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  searchBarSkeleton: {
    height: 48,
    marginTop: 12,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  searchPlaceholderBone: {
    width: '68%',
    height: 13,
    borderRadius: 6,
  },

  // Shared section heading
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitleBone: {
    height: 19,
    borderRadius: 7,
  },
  sectionActionBone: {
    height: 13,
    borderRadius: 6,
  },

  // 2. Featured Activity Grid
  trackSection: {
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingTop: 14,
    paddingBottom: 6,
    gap: 10,
  },
  bentoTopRow: {
    flexDirection: 'row',
    gap: 10,
    height: 232,
  },
  bentoHeroOuter: {
    flex: 1.15,
  },
  bentoHeroInner: {
    flex: 1,
    padding: 14,
    justifyContent: 'flex-end',
    gap: 12,
  },
  bentoHeroArtBone: {
    flex: 1,
    borderRadius: 14,
  },
  bentoRightStack: {
    flex: 1,
    gap: 10,
  },
  bentoSmallOuter: {
    flex: 1,
  },
  bentoSmallInner: {
    flex: 1,
    padding: 12,
    justifyContent: 'flex-end',
  },
  bentoSmallTitleBone: {
    width: '72%',
    height: 14,
    borderRadius: 6,
  },
  bentoBottomRow: {
    flexDirection: 'row',
    gap: 10,
    height: 158,
  },
  bentoBottomLeftOuter: {
    flex: 0.94,
  },
  bentoBottomRightOuter: {
    flex: 1.06,
  },
  bentoBottomInner: {
    flex: 1,
    padding: 12,
    justifyContent: 'flex-end',
  },
  bentoTitleBone: {
    width: '64%',
    height: 15,
    borderRadius: 6,
  },

  // 3. My Activities
  activitiesSection: {
    paddingHorizontal: CARD_PADDING,
    paddingTop: 24,
  },
  segmentedBarOuter: {
    marginBottom: 16,
  },
  segmentedBarInner: {
    flexDirection: 'row',
    padding: 3,
    gap: 6,
  },
  segmentActiveBone: {
    flex: 1,
    height: 30,
    borderRadius: 9,
  },
  segmentInactiveSpacer: {
    flex: 1,
    height: 30,
  },
  timelineList: {
    gap: 10,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  railCol: {
    width: 34,
    alignItems: 'center',
    paddingTop: 6,
    gap: 4,
  },
  railMonthBone: {
    width: 24,
    height: 9,
    borderRadius: 4,
  },
  railDayBone: {
    width: 20,
    height: 16,
    borderRadius: 5,
  },
  railLine: {
    flex: 1,
    width: 1,
    marginTop: 2,
  },
  activityCardOuter: {
    flex: 1,
  },
  activityCardInner: {
    flexDirection: 'row',
    padding: 10,
    gap: 12,
  },
  activityThumbBone: {
    width: 68,
    height: 68,
    borderRadius: 10,
  },
  activityBody: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 6,
  },
  activityTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activityPillBone: {
    width: 64,
    height: 16,
    borderRadius: 8,
  },
  activityHobbyBone: {
    width: 58,
    height: 11,
    borderRadius: 5,
  },
  activityTitleBone: {
    width: '82%',
    height: 14,
    borderRadius: 6,
  },
  activityMetaBone: {
    width: '66%',
    height: 11,
    borderRadius: 5,
  },

  // 4. Community Updates
  updatesSection: {
    paddingTop: 24,
  },
  filterPillsRow: {
    flexDirection: 'row',
    paddingHorizontal: CARD_PADDING,
    gap: 8,
    marginBottom: 14,
  },
  filterPillBone: {
    height: 28,
    borderRadius: 999,
  },
  horizontalViewport: {
    flexDirection: 'row',
    paddingLeft: CARD_PADDING,
    gap: 12,
    overflow: 'hidden',
  },
  updateCardInner: {
    padding: 15,
    gap: 9,
  },
  updateAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 2,
  },
  updateAvatarBone: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  updateAuthorMeta: {
    flex: 1,
    gap: 5,
  },
  updateCommunityBone: {
    width: '62%',
    height: 12,
    borderRadius: 5,
  },
  updateTimeBone: {
    width: '36%',
    height: 10,
    borderRadius: 5,
  },
  updateTypeBadgeBone: {
    width: 54,
    height: 20,
    borderRadius: 10,
  },
  updateTitleBone: {
    width: '78%',
    height: 15,
    borderRadius: 6,
  },
  updateBodyBone: {
    width: '94%',
    height: 11,
    borderRadius: 5,
  },
  updateBodyShortBone: {
    width: '68%',
    height: 11,
    borderRadius: 5,
  },

  // 5. Friend Circle
  circleSection: {
    paddingHorizontal: CARD_PADDING,
    paddingTop: 24,
  },
  friendsStrip: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  friendChip: {
    alignItems: 'center',
    width: 52,
    gap: 5,
  },
  circleAvatarBone: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  friendNameBone: {
    width: 34,
    height: 10,
    borderRadius: 5,
  },
  circleCardInner: {
    padding: 14,
    gap: 8,
  },
  circleTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  circleSmallAvatarBone: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  circleWhoBone: {
    flex: 1,
    maxWidth: 130,
    height: 12,
    borderRadius: 6,
  },
  circleTagBone: {
    marginLeft: 'auto',
    width: 78,
    height: 16,
    borderRadius: 8,
  },
  circleTitleBone: {
    width: '74%',
    height: 14,
    borderRadius: 6,
  },
  circleSubBone: {
    width: '54%',
    height: 11,
    borderRadius: 5,
  },

  // 6. My Communities (Horizontal logo-first row)
  communitiesSection: {
    paddingTop: 24,
  },
  communityHorizontalScroll: {
    paddingHorizontal: 20,
    gap: 14,
  },
  communityHorizontalItem: {
    width: 86,
    alignItems: 'flex-start',
  },
  communityLogoBone: {
    width: 82,
    height: 82,
    borderRadius: 16,
    marginBottom: 8,
  },
  communityNameBone: {
    width: 76,
    height: 13,
    borderRadius: 4,
    marginBottom: 4,
  },
  communityMetaBone: {
    width: 52,
    height: 10,
    borderRadius: 4,
  },
});

export default HomeSkeleton;
