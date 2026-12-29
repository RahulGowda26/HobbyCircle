// src/screens/home/components/HomePeopleCardsSection.tsx
// Section: People You May Connect With — Vertical Spotlight Discovery Experience
// Replaces previous horizontal cards with a vertically large, visually prominent spotlight.
//
// Key Features:
// - One person highlighted at a time in a portrait showcase
// - Large portrait photograph with proper aspect ratio and subtle high-contrast gradient
// - Real deterministic match percentage score based on genuine profile signals:
//   (shared hobbies, skill tier similarity, availability overlap, GPS distance, playstyles)
//   Falls back cleanly to "Discover common interests" when data is insufficient.
// - Smooth vertical swipe/scroll gestures with dampening physics and zero Home screen scroll conflicts
// - Subtle vertical progress indicators + one-tap discover arrows
// - Clear, immediately discoverable Connect / Requested / Connected action states
// - Android-optimized 60fps native driver animations

import React, { useState, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Animated,
  PanResponder,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, useAppTheme } from '../../../theme';
import { getAvatarImageUrl } from '../../../constants/images';
import { getCanonicalAvatarUrl } from '../../../utils/avatar';
import type { HomeSuggestedPerson } from '../../../types/home';

export interface HomePeopleCardsSectionProps {
  title?: string;
  people: HomeSuggestedPerson[];
  onPressCard: (person: HomeSuggestedPerson) => void;
  onPressConnect: (person: HomeSuggestedPerson) => void;
  connectingUserId?: string | null;
  onPressSeeAll?: () => void;
}

function getHobbyEmoji(name?: string): string {
  if (!name) return '🎯';
  const n = name.toLowerCase();
  if (n.includes('tennis')) return '🎾';
  if (n.includes('football') || n.includes('soccer')) return '⚽';
  if (n.includes('badminton')) return '🏸';
  if (n.includes('run') || n.includes('jog')) return '🏃';
  if (n.includes('cycle') || n.includes('cycling')) return '🚴';
  if (n.includes('swim')) return '🏊';
  if (n.includes('basket')) return '🏀';
  if (n.includes('cricket')) return '🏏';
  if (n.includes('yoga') || n.includes('pilates')) return '🧘';
  if (n.includes('chess') || n.includes('board')) return '♟️';
  if (n.includes('music') || n.includes('guitar') || n.includes('sing')) return '🎸';
  if (n.includes('photo')) return '📷';
  if (n.includes('hike') || n.includes('trail')) return '🥾';
  if (n.includes('climb') || n.includes('boulder')) return '🧗';
  if (n.includes('cook') || n.includes('bake')) return '🍳';
  if (n.includes('read') || n.includes('book')) return '📚';
  return '✨';
}

function formatSkillLevel(level?: string): string {
  if (!level) return 'Intermediate';
  const lower = level.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export interface ProfileCompatibilityInfo {
  hasSufficientData: boolean;
  scorePercentage: number | null;
  displayBadgeText: string;
}

/**
 * Transparent, deterministic compatibility evaluation based on actual signals:
 * - Shared hobbies & interests (candidate hobbies & current user's hobbies)
 * - Skill-level compatibility
 * - Availability overlap
 * - Distance proximity (if GPS available)
 * - Playstyle compatibility
 *
 * If insufficient data exists (e.g. 0 shared hobbies, empty profile),
 * displays "Discover common interests" instead of inventing a match score.
 */
export function evaluateCompatibility(person: HomeSuggestedPerson): ProfileCompatibilityInfo {
  const breakdown = person.breakdown;
  const sharedHobby = person.sharedHobbyName;
  const hasHobbies = person.hobbies && person.hobbies.length > 0;

  // In MatchingService:
  // - If sharedHobbies.length > 0: base hobbyScore is >= 30.
  // - If no shared hobbies: hobbyScore defaults to 5.
  const hasGenuineSharedHobby = Boolean(sharedHobby) || (breakdown && breakdown.hobbyScore > 5);

  if (!hasGenuineSharedHobby || !hasHobbies) {
    return {
      hasSufficientData: false,
      scorePercentage: null,
      displayBadgeText: 'Discover common interests',
    };
  }

  // Real deterministic score out of 100 calculated from actual profile data
  const score = Math.round(Math.min(100, Math.max(25, person.matchScore || 0)));

  return {
    hasSufficientData: true,
    scorePercentage: score,
    displayBadgeText: `${score}% Match`,
  };
}

export const HomePeopleCardsSection = React.memo(
  function HomePeopleCardsSection({
    title = 'People You May Connect With',
    people = [],
    onPressCard,
    onPressConnect,
    connectingUserId,
    onPressSeeAll,
  }: HomePeopleCardsSectionProps) {
    const { colors, isDark } = useAppTheme();
    const { width: windowWidth } = useWindowDimensions();

    const [activeIndex, setActiveIndex] = useState(0);
    const activeIndexRef = useRef(0);
    activeIndexRef.current = activeIndex;

    // Animation values for smooth vertical slide & fade transitions
    const cardTranslateY = useRef(new Animated.Value(0)).current;
    const cardOpacity = useRef(new Animated.Value(1)).current;
    const isAnimatingRef = useRef(false);

    // Responsive spotlight card dimensions
    const CARD_WIDTH = Math.round(windowWidth - Spacing[4] * 2);
    const CARD_HEIGHT = Math.min(510, Math.max(450, Math.round(windowWidth * 1.22)));

    // Transition smoothly between profiles
    const transitionToProfile = useCallback(
      (targetIndex: number, direction: 'up' | 'down') => {
        if (isAnimatingRef.current || people.length <= 1) return;
        isAnimatingRef.current = true;

        const outOffset = direction === 'up' ? -70 : 70;
        const inOffset = direction === 'up' ? 70 : -70;

        // Slide out active card
        Animated.parallel([
          Animated.timing(cardTranslateY, {
            toValue: outOffset,
            duration: 130,
            useNativeDriver: true,
          }),
          Animated.timing(cardOpacity, {
            toValue: 0.1,
            duration: 120,
            useNativeDriver: true,
          }),
        ]).start(() => {
          activeIndexRef.current = targetIndex;
          setActiveIndex(targetIndex);
          cardTranslateY.setValue(inOffset);

          // Slide in next card
          Animated.parallel([
            Animated.spring(cardTranslateY, {
              toValue: 0,
              tension: 80,
              friction: 9,
              useNativeDriver: true,
            }),
            Animated.timing(cardOpacity, {
              toValue: 1,
              duration: 150,
              useNativeDriver: true,
            }),
          ]).start(() => {
            isAnimatingRef.current = false;
          });
        });
      },
      [cardOpacity, cardTranslateY, people.length]
    );

    const handleNextProfile = useCallback(() => {
      if (people.length <= 1) return;
      const nextIndex = (activeIndexRef.current + 1) % people.length;
      transitionToProfile(nextIndex, 'up');
    }, [people.length, transitionToProfile]);

    const handlePrevProfile = useCallback(() => {
      if (people.length <= 1) return;
      const prevIndex = (activeIndexRef.current - 1 + people.length) % people.length;
      transitionToProfile(prevIndex, 'down');
    }, [people.length, transitionToProfile]);

    // PanResponder for vertical swipe gestures
    // Carefully configured so it NEVER conflicts with Home screen's vertical scrolling:
    // - onStartShouldSetPanResponder is false so normal taps pass through
    // - onMoveShouldSetPanResponder only activates on steep, deliberate vertical movement (> 20dp)
    // - onPanResponderTerminationRequest returns true so Android parent ScrollView can reclaim smoothly
    const panResponder = useRef(
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_evt, gestureState) => {
          if (people.length <= 1 || isAnimatingRef.current) return false;
          return (
            Math.abs(gestureState.dy) > 20 &&
            Math.abs(gestureState.dy) > Math.abs(gestureState.dx) * 1.5
          );
        },
        onPanResponderGrant: () => {
          cardTranslateY.stopAnimation();
        },
        onPanResponderMove: (_evt, gestureState) => {
          // Physics dampening
          cardTranslateY.setValue(gestureState.dy * 0.55);
        },
        onPanResponderRelease: (_evt, gestureState) => {
          const dy = gestureState.dy;
          const vy = gestureState.vy;
          const SWIPE_DISTANCE_THRESHOLD = 40;
          const SWIPE_VELOCITY_THRESHOLD = 0.35;

          if (dy < -SWIPE_DISTANCE_THRESHOLD || vy < -SWIPE_VELOCITY_THRESHOLD) {
            // Swiped UP -> Discover next person
            handleNextProfile();
          } else if (dy > SWIPE_DISTANCE_THRESHOLD || vy > SWIPE_VELOCITY_THRESHOLD) {
            // Swiped DOWN -> Go back to previous person
            handlePrevProfile();
          } else {
            // Snap back naturally
            Animated.spring(cardTranslateY, {
              toValue: 0,
              tension: 80,
              friction: 8,
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderTerminationRequest: () => true,
        onPanResponderTerminate: () => {
          Animated.spring(cardTranslateY, {
            toValue: 0,
            tension: 80,
            friction: 8,
            useNativeDriver: true,
          }).start();
        },
      })
    ).current;

    // Prepare current person data
    const activePerson = people[activeIndex] || people[0];

    const currentProfileDetails = useMemo(() => {
      if (!activePerson) return null;

      const raw = activePerson.profile as any;
      const firstName = raw?.first_name || 'Member';
      const lastName = raw?.last_name ? ` ${raw.last_name.charAt(0)}.` : '';
      const name = `${firstName}${lastName}`;
      const avatarUrl = getCanonicalAvatarUrl(activePerson.profile);

      const ageStr = activePerson.age ? `, ${activePerson.age}` : '';
      const bio = activePerson.profile?.bio || null;

      // Extract hobbies
      const sharedHobby = activePerson.sharedHobbyName || null;
      const otherHobbies = (activePerson.hobbies || [])
        .map((h) => h.hobby?.name)
        .filter((hName): hName is string => Boolean(hName && hName !== sharedHobby))
        .slice(0, 2);

      const skillLevelStr = activePerson.sharedSkillLevel
        ? formatSkillLevel(activePerson.sharedSkillLevel)
        : null;

      const distanceStr =
        activePerson.distanceKm != null
          ? `${Math.round(activePerson.distanceKm)} km away`
          : null;

      const mutualCount =
        raw?.mutual_count ?? (activePerson as any).mutualConnectionsCount ?? null;

      const compatibility = evaluateCompatibility(activePerson);

      const isConnected = activePerson.connectionStatus === 'accepted';
      const isPending = activePerson.connectionStatus === 'pending';
      const isConnecting = connectingUserId === activePerson.profile.id;

      return {
        raw: activePerson,
        name,
        ageStr,
        avatarUrl,
        bio,
        sharedHobby,
        otherHobbies,
        skillLevelStr,
        distanceStr,
        availabilitySummary: activePerson.availabilitySummary || null,
        mutualCount,
        compatibility,
        isConnected,
        isPending,
        isConnecting,
        isOnline: raw?.is_online ?? true,
        isVerified: Boolean(raw?.is_verified),
      };
    }, [activePerson, connectingUserId]);

    if (!people || people.length === 0 || !currentProfileDetails) {
      return null;
    }

    return (
      <View style={styles.container}>
        {/* Header Row: Olive people icon + Title + See All */}
        <View style={styles.headerRow}>
          <View style={styles.titleRow}>
            <Ionicons name="people" size={19} color={colors.accent} />
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {title}
            </Text>
          </View>
          {onPressSeeAll && (
            <TouchableOpacity
              onPress={onPressSeeAll}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.seeAllBtn}
              accessibilityRole="button"
              accessibilityLabel="See all recommended connections"
            >
              <Text style={[styles.seeAllText, { color: colors.accent }]}>See All</Text>
              <Ionicons name="chevron-forward" size={13} color={colors.accent} />
            </TouchableOpacity>
          )}
        </View>

        {/* Vertical Spotlight Card Area */}
        <View style={styles.spotlightContainer}>
          <Animated.View
            {...panResponder.panHandlers}
            style={[
              styles.cardWrapper,
              {
                width: CARD_WIDTH,
                height: CARD_HEIGHT,
                transform: [{ translateY: cardTranslateY }],
                opacity: cardOpacity,
              },
            ]}
          >
            <TouchableOpacity
              style={styles.cardTouchSurface}
              activeOpacity={0.96}
              onPress={() => onPressCard(currentProfileDetails.raw)}
              accessibilityRole="button"
              accessibilityLabel={`Profile spotlight: ${currentProfileDetails.name}`}
            >
              {/* 1. Large Portrait Photograph */}
              <Image
                source={{ uri: currentProfileDetails.avatarUrl }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />

              {/* 2. Carefully Designed Dark Contrast Gradient Overlay */}
              <LinearGradient
                colors={['rgba(0,0,0,0.5)', 'transparent', 'rgba(5,5,5,0.72)', 'rgba(5,5,5,0.96)']}
                locations={[0, 0.22, 0.58, 1.0]}
                style={StyleSheet.absoluteFill}
              />

              {/* 3. Top Row: Compatibility Match Badge + Progress Position Indicator */}
              <View style={styles.topBar}>
                {/* Real Match Score Pill */}
                {currentProfileDetails.compatibility.hasSufficientData ? (
                  <View style={styles.matchScoreBadge}>
                    <Ionicons name="sparkles" size={13} color={colors.accent} />
                    <Text style={styles.matchScoreText}>
                      {currentProfileDetails.compatibility.displayBadgeText}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.discoverBadge}>
                    <Ionicons name="compass-outline" size={13} color="#CBD5E1" />
                    <Text style={styles.discoverBadgeText}>Discover common interests</Text>
                  </View>
                )}

                {/* Profile Position / Index Badge */}
                <View style={styles.positionBadge}>
                  <Text style={styles.positionBadgeText}>
                    {activeIndex + 1} of {people.length}
                  </Text>
                  {currentProfileDetails.isVerified && (
                    <Ionicons
                      name="checkmark-circle"
                      size={14}
                      color={colors.accent}
                      style={{ marginLeft: 4 }}
                    />
                  )}
                </View>
              </View>

              {/* Right Vertical Discovery Navigation & Progress Bar */}
              {people.length > 1 && (
                <View style={styles.floatingRightNav}>
                  {/* Up / Previous chevron */}
                  <TouchableOpacity
                    style={[
                      styles.chevronBtn,
                      activeIndex === 0 && { opacity: 0.35 },
                    ]}
                    onPress={handlePrevProfile}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel="Previous profile"
                  >
                    <Ionicons name="chevron-up" size={14} color="#FFFFFF" />
                  </TouchableOpacity>

                  {/* Vertical Progress Dashes */}
                  <View style={styles.dashTrack}>
                    {people.map((_, idx) => (
                      <TouchableOpacity
                        key={idx}
                        onPress={() =>
                          transitionToProfile(
                            idx,
                            idx > activeIndexRef.current ? 'up' : 'down'
                          )
                        }
                        activeOpacity={0.7}
                        style={[
                          styles.progressDash,
                          idx === activeIndex
                            ? [styles.activeProgressDash, { backgroundColor: colors.accent }]
                            : styles.inactiveProgressDash,
                        ]}
                      />
                    ))}
                  </View>

                  {/* Down / Next chevron */}
                  <TouchableOpacity
                    style={styles.chevronBtn}
                    onPress={handleNextProfile}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel="Next profile"
                  >
                    <Ionicons name="chevron-down" size={14} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              )}

              {/* 4. Bottom Information Overlay */}
              <View style={styles.bottomContent}>
                {/* Name, Age & Online Dot */}
                <View style={styles.nameRow}>
                  <Text style={styles.personName} numberOfLines={1}>
                    {currentProfileDetails.name}
                    <Text style={styles.personAge}>{currentProfileDetails.ageStr}</Text>
                  </Text>
                  {currentProfileDetails.isOnline && (
                    <View style={styles.onlineDot} />
                  )}
                </View>

                {/* Subtitle Row: Distance & Availability Signals */}
                <View style={styles.signalsRow}>
                  {currentProfileDetails.distanceStr && (
                    <View style={styles.signalItem}>
                      <Ionicons name="location-sharp" size={12} color={colors.accent} />
                      <Text style={styles.signalText}>
                        {currentProfileDetails.distanceStr}
                      </Text>
                    </View>
                  )}
                  {currentProfileDetails.availabilitySummary && (
                    <View style={styles.signalItem}>
                      <Ionicons name="time-outline" size={12} color="#94A3B8" />
                      <Text style={styles.signalText}>
                        {currentProfileDetails.availabilitySummary}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Short Bio / Introduction */}
                {currentProfileDetails.bio ? (
                  <Text style={styles.bioText} numberOfLines={2}>
                    {currentProfileDetails.bio}
                  </Text>
                ) : null}

                {/* Main Hobbies and Shared Interests Pills */}
                <View style={styles.hobbiesRow}>
                  {currentProfileDetails.sharedHobby && (
                    <View
                      style={[
                        styles.sharedHobbyPill,
                        { borderColor: colors.accent, backgroundColor: 'rgba(166, 187, 88, 0.18)' },
                      ]}
                    >
                      <Text style={styles.hobbyEmoji}>
                        {getHobbyEmoji(currentProfileDetails.sharedHobby)}
                      </Text>
                      <Text style={[styles.sharedHobbyText, { color: colors.accent }]}>
                        {currentProfileDetails.sharedHobby}
                      </Text>
                      <View style={[styles.sharedDot, { backgroundColor: colors.accent }]} />
                    </View>
                  )}

                  {currentProfileDetails.otherHobbies.map((hName, idx) => (
                    <View key={idx} style={styles.otherHobbyPill}>
                      <Text style={styles.hobbyEmoji}>{getHobbyEmoji(hName)}</Text>
                      <Text style={styles.otherHobbyText}>{hName}</Text>
                    </View>
                  ))}

                  {currentProfileDetails.skillLevelStr && (
                    <View style={styles.skillPill}>
                      <Text style={styles.skillPillText}>
                        {currentProfileDetails.skillLevelStr}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Mutual Connections if available */}
                {currentProfileDetails.mutualCount != null &&
                  currentProfileDetails.mutualCount > 0 && (
                    <View style={styles.mutualRow}>
                      <Ionicons name="people-outline" size={12} color="#94A3B8" />
                      <Text style={styles.mutualText}>
                        {currentProfileDetails.mutualCount} mutual connections
                      </Text>
                    </View>
                  )}

                {/* 5. Primary Action: Connect Button with Accurate State */}
                <View style={styles.actionRow}>
                  {currentProfileDetails.isConnecting ? (
                    <View
                      style={[
                        styles.actionButton,
                        { backgroundColor: colors.accent, opacity: 0.8 },
                      ]}
                    >
                      <ActivityIndicator size="small" color="#050505" />
                    </View>
                  ) : currentProfileDetails.isConnected ? (
                    <View style={styles.connectedButton}>
                      <Ionicons name="checkmark-circle" size={15} color="#10B981" />
                      <Text style={styles.connectedButtonText}>Connected</Text>
                    </View>
                  ) : currentProfileDetails.isPending ? (
                    <View style={styles.requestedButton}>
                      <Ionicons name="time-outline" size={15} color="#F59E0B" />
                      <Text style={styles.requestedButtonText}>Requested</Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={[styles.actionButton, { backgroundColor: colors.accent }]}
                      onPress={() => onPressConnect(currentProfileDetails.raw)}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      accessibilityLabel={`Send connection request to ${currentProfileDetails.name}`}
                    >
                      <Ionicons name="person-add" size={15} color="#050505" />
                      <Text style={styles.actionButtonText}>Connect</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    marginVertical: Spacing[4],
    backgroundColor: 'transparent',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing[4],
    marginBottom: 12,
  },
  titleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 8,
  },
  sectionTitle: {
    flex: 1,
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    letterSpacing: -0.3,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
  },
  spotlightContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing[4],
  },
  cardWrapper: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#0F1318',
    position: 'relative',
  },
  cardTouchSurface: {
    flex: 1,
    position: 'relative',
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    zIndex: 10,
  },
  matchScoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(10, 14, 18, 0.82)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(166, 187, 88, 0.35)',
  },
  matchScoreText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#FFFFFF',
    letterSpacing: 0.1,
  },
  discoverBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(10, 14, 18, 0.82)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  discoverBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#CBD5E1',
  },
  positionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  positionBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#E2E8F0',
  },
  floatingRightNav: {
    position: 'absolute',
    right: 12,
    top: '32%',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    zIndex: 15,
  },
  chevronBtn: {
    padding: 3,
  },
  dashTrack: {
    marginVertical: 4,
    alignItems: 'center',
    gap: 4,
  },
  progressDash: {
    width: 3.5,
    borderRadius: 2,
  },
  inactiveProgressDash: {
    height: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  activeProgressDash: {
    height: 14,
  },
  bottomContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 24,
    zIndex: 10,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  personName: {
    fontFamily: FontFamily.bold,
    fontSize: 21,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  personAge: {
    fontFamily: FontFamily.semiBold,
    fontSize: 18,
    color: '#E2E8F0',
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  signalsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 6,
  },
  signalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  signalText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
  },
  bioText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: '#CBD5E1',
    marginBottom: 8,
  },
  hobbiesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  sharedHobbyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  sharedHobbyText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
  },
  sharedDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginLeft: 2,
  },
  otherHobbyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    gap: 4,
  },
  otherHobbyText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#E2E8F0',
  },
  hobbyEmoji: {
    fontSize: 11,
  },
  skillPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  skillPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: '#94A3B8',
  },
  mutualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 10,
  },
  mutualText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#94A3B8',
  },
  actionRow: {
    marginTop: 4,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 42,
    borderRadius: 21,
    width: '100%',
  },
  actionButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#050505',
    letterSpacing: -0.1,
  },
  requestedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 42,
    borderRadius: 21,
    width: '100%',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  requestedButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#F59E0B',
  },
  connectedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 42,
    borderRadius: 21,
    width: '100%',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  connectedButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#10B981',
  },
});
