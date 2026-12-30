// src/screens/home/components/HomeFeaturedActivityGrid.tsx
// FORAY — Borderless Asymmetrical 3D Activity Diorama Grid matching reference design
//
// Design Language:
// - Pure black (#000000) open canvas — zero rectangular card borders or boxes
// - Five colourful 3D sculpted dioramas floating seamlessly with soft lighting & shadows:
//   1. Track an Activity (Left hero ~45% width): Map, GPS route, compass & 5 hobby badges
//   2. Log an Activity (Upper-middle ~27% width): Spiral checklist notebook & pen
//   3. View Progress (Upper-right ~26.5% width): Ascending 3D bar chart & cyan trend arrow
//   4. Set Goals (Lower-middle ~29% width): Crimson bullseye target & golden arrow
//   5. Plan with Friends (Lower-right ~31.5% width): Calendar & 3 friend figures
// - Crisp React Native titles & circular color-ringed arrow indicators positioned cleanly below each object

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Image,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing } from '../../../theme';
import { useGlassTokens } from '../../../components/ui';
import { hobbySessionService } from '../../../services/tracker/hobby-session.service';
import type { LiveSessionState } from '../../../types/hobby-session';

const IMG_TRACK_ACTIVITY = require('../../../assets/images/home_tiles/track_activity.png');
const IMG_LOG_ACTIVITY = require('../../../assets/images/home_tiles/log_activity.png');
const IMG_VIEW_PROGRESS = require('../../../assets/images/home_tiles/view_progress.png');
const IMG_SET_GOALS = require('../../../assets/images/home_tiles/set_goals.png');
const IMG_PLAN_FRIENDS = require('../../../assets/images/home_tiles/plan_friends.png');

const FORAY_GREEN = '#22C55E';

export interface HomeFeaturedActivityGridProps {
  onTrackActivity: () => void;
  onContinueTracking?: () => void;
  onLogActivity: () => void;
  onViewProgress: () => void;
  onSetGoals: () => void;
  onPlanWithFriends: () => void;
  onViewPastTracks?: () => void;
  onPressViewPastTracks?: () => void;
}

function formatElapsed(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export const HomeFeaturedActivityGrid = React.memo(
  function HomeFeaturedActivityGrid({
    onTrackActivity,
    onContinueTracking,
    onLogActivity,
    onViewProgress,
    onSetGoals,
    onPlanWithFriends,
  }: HomeFeaturedActivityGridProps) {
    const { width: screenWidth } = useWindowDimensions();
    const glass = useGlassTokens();
    const isDesktopWeb = Platform.OS === 'web' && screenWidth >= 900;
    const [hoveredTile, setHoveredTile] = useState<string | null>(null);

    const [liveState, setLiveState] = useState<LiveSessionState>(() =>
      hobbySessionService.getState()
    );

    useEffect(() => {
      const unsub = hobbySessionService.subscribe((next) => {
        setLiveState(next);
      });
      return () => unsub();
    }, []);

    const isSessionActive =
      liveState.status === 'recording' || liveState.status === 'paused';

    const titleColor = glass.isDark ? '#FFFFFF' : glass.textPrimary;
    const canvasBg = glass.isDark ? '#000000' : glass.canvasBg;

    // Responsive diorama height scaled smoothly across iPhone & Android viewports
    const containerHeight = Math.max(264, Math.min(320, Math.round(screenWidth * 0.69)));
    const isNarrow = screenWidth < 375;

    const liveBadgeLabel = isSessionActive
      ? `${liveState.status === 'paused' ? 'Paused' : 'Live'} · ${formatElapsed(liveState.durationSeconds)}`
      : null;

    if (isDesktopWeb) {
      const compactTiles = [
        {
          key: 'log',
          title: 'Log an Activity',
          subtitle: 'Record completed sessions',
          image: IMG_LOG_ACTIVITY,
          onPress: onLogActivity,
          arrowStyle: styles.arrowAmber,
          arrowColor: '#FBBF24',
        },
        {
          key: 'progress',
          title: 'View Progress',
          subtitle: 'Streaks & personal stats',
          image: IMG_VIEW_PROGRESS,
          onPress: onViewProgress,
          arrowStyle: styles.arrowTeal,
          arrowColor: '#2DD4BF',
        },
        {
          key: 'goals',
          title: 'Set Goals',
          subtitle: 'Milestones & challenges',
          image: IMG_SET_GOALS,
          onPress: onSetGoals,
          arrowStyle: styles.arrowAmber,
          arrowColor: '#FBBF24',
        },
        {
          key: 'plan',
          title: 'Plan with Friends',
          subtitle: 'Coordinate group sessions',
          image: IMG_PLAN_FRIENDS,
          onPress: onPlanWithFriends,
          arrowStyle: styles.arrowViolet,
          arrowColor: '#A78BFA',
        },
      ];

      return (
        <View style={styles.desktopBento} accessibilityLabel="Featured activity grid">
          {/* Left Hero Bento Card: Track an Activity */}
          <Pressable
            onPress={isSessionActive && onContinueTracking ? onContinueTracking : onTrackActivity}
            onHoverIn={() => setHoveredTile('track')}
            onHoverOut={() => setHoveredTile((k) => (k === 'track' ? null : k))}
            accessibilityRole="button"
            accessibilityLabel={isSessionActive ? 'Continue active tracking session' : 'Track an Activity'}
            style={[
              styles.bentoHeroCard,
              hoveredTile === 'track' && styles.bentoCardHovered,
            ]}
          >
            {liveBadgeLabel ? (
              <View style={styles.liveBadgeDesktop}>
                <View style={styles.liveDot} />
                <Text style={styles.liveBadgeText} numberOfLines={1}>
                  {liveBadgeLabel}
                </Text>
              </View>
            ) : null}

            <View style={styles.bentoHeroArt}>
              <Image source={IMG_TRACK_ACTIVITY} style={styles.artImage} resizeMode="contain" />
            </View>

            <View style={styles.bentoFooterRow}>
              <View style={styles.bentoTextCol}>
                <Text style={[styles.bentoHeroTitle, { color: titleColor }]}>
                  {isSessionActive ? 'Resume Activity' : 'Track an Activity'}
                </Text>
                <Text style={styles.bentoSubtitle}>Live GPS routes, pace & metrics</Text>
              </View>
              <View style={[styles.arrowCircle, styles.arrowBlue]}>
                <Ionicons name="arrow-forward" size={15} color="#60A5FA" />
              </View>
            </View>
          </Pressable>

          {/* Right 2x2 Bento Grid */}
          <View style={styles.bentoRightGrid}>
            <View style={styles.bentoRow}>
              {compactTiles.slice(0, 2).map((tile) => (
                <Pressable
                  key={tile.key}
                  onPress={tile.onPress}
                  onHoverIn={() => setHoveredTile(tile.key)}
                  onHoverOut={() => setHoveredTile((k) => (k === tile.key ? null : k))}
                  accessibilityRole="button"
                  accessibilityLabel={tile.title}
                  style={[
                    styles.bentoSmallCard,
                    hoveredTile === tile.key && styles.bentoCardHovered,
                  ]}
                >
                  <View style={styles.bentoSmallTop}>
                    <View style={styles.bentoSmallArt}>
                      <Image source={tile.image} style={styles.artImage} resizeMode="contain" />
                    </View>
                    <View style={[styles.smallArrowCircle, tile.arrowStyle]}>
                      <Ionicons name="arrow-forward" size={12} color={tile.arrowColor} />
                    </View>
                  </View>
                  <View style={styles.bentoTextCol}>
                    <Text style={[styles.bentoSmallTitle, { color: titleColor }]}>{tile.title}</Text>
                    <Text style={styles.bentoSubtitle} numberOfLines={1}>
                      {tile.subtitle}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>

            <View style={styles.bentoRow}>
              {compactTiles.slice(2, 4).map((tile) => (
                <Pressable
                  key={tile.key}
                  onPress={tile.onPress}
                  onHoverIn={() => setHoveredTile(tile.key)}
                  onHoverOut={() => setHoveredTile((k) => (k === tile.key ? null : k))}
                  accessibilityRole="button"
                  accessibilityLabel={tile.title}
                  style={[
                    styles.bentoSmallCard,
                    hoveredTile === tile.key && styles.bentoCardHovered,
                  ]}
                >
                  <View style={styles.bentoSmallTop}>
                    <View style={styles.bentoSmallArt}>
                      <Image source={tile.image} style={styles.artImage} resizeMode="contain" />
                    </View>
                    <View style={[styles.smallArrowCircle, tile.arrowStyle]}>
                      <Ionicons name="arrow-forward" size={12} color={tile.arrowColor} />
                    </View>
                  </View>
                  <View style={styles.bentoTextCol}>
                    <Text style={[styles.bentoSmallTitle, { color: titleColor }]}>{tile.title}</Text>
                    <Text style={styles.bentoSubtitle} numberOfLines={1}>
                      {tile.subtitle}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      );
    }

    return (
      <View
        style={[
          styles.canvas,
          { width: screenWidth, height: containerHeight, backgroundColor: canvasBg },
        ]}
        accessibilityRole="none"
        accessibilityLabel="Featured activity grid"
      >
        {/* A. Track an Activity (Largest Left Hero Diorama) */}
        <TouchableOpacity
          style={styles.heroZone}
          onPress={
            isSessionActive && onContinueTracking ? onContinueTracking : onTrackActivity
          }
          activeOpacity={0.78}
          accessibilityRole="button"
          accessibilityLabel={
            isSessionActive ? 'Continue active tracking session' : 'Track an Activity'
          }
          accessibilityHint="Opens live GPS activity tracking"
        >
          {liveBadgeLabel ? (
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveBadgeText} numberOfLines={1}>
                {liveBadgeLabel}
              </Text>
            </View>
          ) : null}

          <View style={styles.heroArtWrap}>
            <Image
              source={IMG_TRACK_ACTIVITY}
              style={styles.artImage}
              resizeMode="contain"
            />
          </View>

          <View style={styles.heroLabelRow}>
            <Text
              style={[
                styles.heroTitle,
                { color: titleColor, fontSize: isNarrow ? 13.5 : 15 },
              ]}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {isSessionActive ? 'Resume\nActivity' : 'Track an\nActivity'}
            </Text>
            <View style={[styles.arrowCircle, styles.arrowBlue]}>
              <Ionicons name="arrow-forward" size={14} color="#60A5FA" />
            </View>
          </View>
        </TouchableOpacity>

        {/* B. Log an Activity (Upper-Middle Compact Diorama) */}
        <TouchableOpacity
          style={styles.logZone}
          onPress={onLogActivity}
          activeOpacity={0.78}
          accessibilityRole="button"
          accessibilityLabel="Log an Activity"
          accessibilityHint="Opens manual entry to log a completed activity"
        >
          <View style={styles.compactArtWrap}>
            <Image
              source={IMG_LOG_ACTIVITY}
              style={styles.artImage}
              resizeMode="contain"
            />
          </View>
          <View style={styles.compactLabelRow}>
            <Text
              style={[
                styles.compactTitle,
                { color: titleColor, fontSize: isNarrow ? 10.5 : 11.5 },
              ]}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
            >
              {'Log an\nActivity'}
            </Text>
            <View style={[styles.smallArrowCircle, styles.arrowAmber]}>
              <Ionicons name="arrow-forward" size={11} color="#FBBF24" />
            </View>
          </View>
        </TouchableOpacity>

        {/* C. View Progress (Upper-Right Compact Diorama) */}
        <TouchableOpacity
          style={styles.progressZone}
          onPress={onViewProgress}
          activeOpacity={0.78}
          accessibilityRole="button"
          accessibilityLabel="View Progress"
          accessibilityHint="Opens activity statistics and personal progress"
        >
          <View style={styles.compactArtWrap}>
            <Image
              source={IMG_VIEW_PROGRESS}
              style={styles.artImage}
              resizeMode="contain"
            />
          </View>
          <View style={styles.compactLabelRow}>
            <Text
              style={[
                styles.compactTitle,
                { color: titleColor, fontSize: isNarrow ? 10.5 : 11.5 },
              ]}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
            >
              {'View\nProgress'}
            </Text>
            <View style={[styles.smallArrowCircle, styles.arrowTeal]}>
              <Ionicons name="arrow-forward" size={11} color="#2DD4BF" />
            </View>
          </View>
        </TouchableOpacity>

        {/* D. Set Goals (Lower-Middle Diorama) */}
        <TouchableOpacity
          style={styles.goalsZone}
          onPress={onSetGoals}
          activeOpacity={0.78}
          accessibilityRole="button"
          accessibilityLabel="Set Goals"
          accessibilityHint="Opens personal goal management and challenges"
        >
          <View style={styles.compactArtWrap}>
            <Image
              source={IMG_SET_GOALS}
              style={styles.artImage}
              resizeMode="contain"
            />
          </View>
          <View style={styles.compactLabelRow}>
            <Text
              style={[
                styles.compactTitle,
                { color: titleColor, fontSize: isNarrow ? 11 : 12 },
              ]}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
            >
              {'Set\nGoals'}
            </Text>
            <View style={[styles.smallArrowCircle, styles.arrowAmber]}>
              <Ionicons name="arrow-forward" size={11} color="#FBBF24" />
            </View>
          </View>
        </TouchableOpacity>

        {/* E. Plan with Friends (Lower-Right Diorama) */}
        <TouchableOpacity
          style={styles.planZone}
          onPress={onPlanWithFriends}
          activeOpacity={0.78}
          accessibilityRole="button"
          accessibilityLabel="Plan with Friends"
          accessibilityHint="Opens activity planning with friends"
        >
          <View style={styles.compactArtWrap}>
            <Image
              source={IMG_PLAN_FRIENDS}
              style={styles.artImage}
              resizeMode="contain"
            />
          </View>
          <View style={styles.compactLabelRow}>
            <Text
              style={[
                styles.compactTitle,
                { color: titleColor, fontSize: isNarrow ? 11 : 12 },
              ]}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
            >
              {'Plan with\nFriends'}
            </Text>
            <View style={[styles.smallArrowCircle, styles.arrowViolet]}>
              <Ionicons name="arrow-forward" size={11} color="#A78BFA" />
            </View>
          </View>
        </TouchableOpacity>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  desktopBento: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 28,
    width: '100%',
  },
  bentoHeroCard: {
    flex: 1.15,
    minHeight: 284,
    backgroundColor: '#0C0F14',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 20,
    justifyContent: 'space-between',
    position: 'relative',
  },
  bentoHeroArt: {
    flex: 1,
    width: '100%',
    minHeight: 170,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  bentoRightGrid: {
    flex: 1.65,
    gap: 14,
  },
  bentoRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 14,
  },
  bentoSmallCard: {
    flex: 1,
    minHeight: 135,
    backgroundColor: '#0C0F14',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 16,
    justifyContent: 'space-between',
  },
  bentoCardHovered: {
    backgroundColor: '#12161E',
    borderColor: 'rgba(245, 240, 232, 0.2)',
  },
  bentoSmallTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  bentoSmallArt: {
    width: 68,
    height: 60,
  },
  bentoFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  bentoTextCol: {
    flex: 1,
    gap: 2,
  },
  bentoHeroTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    letterSpacing: -0.3,
  },
  bentoSmallTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    letterSpacing: -0.2,
  },
  bentoSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#8E8A84',
  },
  liveBadgeDesktop: {
    position: 'absolute',
    top: 14,
    left: 14,
    zIndex: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(8, 13, 20, 0.92)',
    borderColor: 'rgba(34, 197, 94, 0.5)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  canvas: {
    position: 'relative',
    marginTop: 2,
    marginBottom: Spacing[4],
    overflow: 'hidden',
  },
  artImage: {
    width: '100%',
    height: '100%',
  },

  // 1. Track an Activity (Hero Left)
  heroZone: {
    position: 'absolute',
    left: '1%',
    top: '0%',
    width: '42.5%',
    height: '85%',
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  heroArtWrap: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  heroLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 6,
    marginTop: -4,
  },
  heroTitle: {
    fontFamily: FontFamily.bold,
    lineHeight: 18.5,
    letterSpacing: -0.25,
    textAlign: 'left',
  },
  arrowCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowBlue: {
    borderColor: '#3B82F6',
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
  },

  // 2. Log an Activity (Upper-Middle)
  logZone: {
    position: 'absolute',
    left: '45%',
    top: '0%',
    width: '27%',
    height: '45%',
    justifyContent: 'space-between',
  },

  // 3. View Progress (Upper-Right)
  progressZone: {
    position: 'absolute',
    left: '72%',
    top: '0%',
    width: '27%',
    height: '45%',
    justifyContent: 'space-between',
  },

  // 4. Set Goals (Lower-Middle — clean diagonal & horizontal air gap from Track rock)
  goalsZone: {
    position: 'absolute',
    left: '41.5%',
    top: '51.5%',
    width: '27.5%',
    height: '47%',
    justifyContent: 'space-between',
  },

  // 5. Plan with Friends (Lower-Right)
  planZone: {
    position: 'absolute',
    left: '69%',
    top: '51.5%',
    width: '30%',
    height: '47%',
    justifyContent: 'space-between',
  },

  compactArtWrap: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  compactLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 2,
    marginTop: -2,
  },
  compactTitle: {
    fontFamily: FontFamily.semiBold,
    lineHeight: 14,
    letterSpacing: -0.2,
    textAlign: 'left',
  },
  smallArrowCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowAmber: {
    borderColor: '#F59E0B',
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
  },
  arrowTeal: {
    borderColor: '#14B8A6',
    backgroundColor: 'rgba(20, 184, 166, 0.14)',
  },
  arrowViolet: {
    borderColor: '#8B5CF6',
    backgroundColor: 'rgba(139, 92, 246, 0.14)',
  },

  liveBadge: {
    position: 'absolute',
    top: 4,
    left: 10,
    zIndex: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(8, 13, 20, 0.9)',
    borderColor: 'rgba(34, 197, 94, 0.5)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: FORAY_GREEN,
  },
  liveBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: '#FFFFFF',
  },
});
