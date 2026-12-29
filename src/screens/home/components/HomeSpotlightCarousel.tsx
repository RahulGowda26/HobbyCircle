// HomeSpotlightCarousel — Cover-flow style carousel with Natural Olive palette
// Section 3: In the Spotlight
// Features: 3:4 aspect ratio posters with peeking side cards, top-left date pill,
// top-right bookmark button, centered title + description underneath, See All action,
// and olive pagination indicator.
// Infinite scrolling in both directions with continuous autoplay & touch pause/resume.

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  Image,
  TouchableOpacity,
  Animated,
  AccessibilityInfo,
} from 'react-native';
import type { ImageSourcePropType } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing, useAppTheme } from '../../../theme';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = Math.round(SCREEN_WIDTH * 0.65);
const CARD_HEIGHT = Math.round(CARD_WIDTH * 1.30);
const CARD_SPACING = 14;
const ITEM_SIZE = CARD_WIDTH + CARD_SPACING;
const SIDE_PADDING = Math.round((SCREEN_WIDTH - CARD_WIDTH) / 2);

const AUTOPLAY_INTERVAL = 4000;

interface SpotlightItem {
  id: string;
  originalId: string;
  title: string;
  description: string;
  badgeText: string;
  imageUrl: string | ImageSourcePropType;
  rawActivity?: ActivityWithDetails;
}

interface HomeSpotlightCarouselProps {
  activities?: ActivityWithDetails[];
  onPressActivity: (activity: ActivityWithDetails) => void;
  onPressSeeAll?: () => void;
}

export const HomeSpotlightCarousel = React.memo(function HomeSpotlightCarousel({
  activities = [],
  onPressActivity,
  onPressSeeAll,
}: HomeSpotlightCarouselProps) {
  const { colors, isDark } = useAppTheme();
  const [bookmarkedIds, setBookmarkedIds] = useState<Record<string, boolean>>({});
  const [reduceMotion, setReduceMotion] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(0);
  activeIndexRef.current = activeIndex;

  const scrollX = useRef(new Animated.Value(0)).current;
  const flatListRef = useRef<Animated.FlatList<SpotlightItem>>(null);
  const isInteractingRef = useRef(false);
  const autoplayTimerRef = useRef<NodeJS.Timeout | null>(null);

  const scrollListToOffset = useCallback((offset: number, animated: boolean) => {
    const list = flatListRef.current as any;
    if (!list) return;
    if (typeof list.scrollToOffset === 'function') {
      list.scrollToOffset({ offset, animated });
    } else if (typeof list.getNode === 'function' && typeof list.getNode().scrollToOffset === 'function') {
      list.getNode().scrollToOffset({ offset, animated });
    }
  }, []);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion
    );
    return () => subscription?.remove();
  }, []);

  const baseItems: Array<Omit<SpotlightItem, 'id' | 'originalId'>> = useMemo(() => {
    if (!activities || activities.length === 0) {
      return [];
    }

    // Filter to genuine upcoming/unexpired activities only
    const nowMs = Date.now();
    const upcomingActivities = activities.filter((act) => {
      if (!act.scheduled_at) return true;
      const scheduledMs = new Date(act.scheduled_at).getTime();
      const endMs = act.end_at ? new Date(act.end_at).getTime() : scheduledMs + 2 * 60 * 60 * 1000;
      return endMs >= nowMs;
    });

    return upcomingActivities.map((act) => {
      const d = act.scheduled_at ? new Date(act.scheduled_at) : new Date();
      const dateStr = d.toLocaleDateString('en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });

      return {
        title: act.title,
        description: act.description || 'Community hobby session with local enthusiasts.',
        badgeText: dateStr,
        imageUrl: (act as any).image_url || getHobbyImageUrl(act.hobby?.name || act.title),
        rawActivity: act,
      };
    });
  }, [activities]);

  const repetitionCount = useMemo(() => {
    if (baseItems.length === 0) return 0;
    return Math.max(8, Math.ceil(32 / (baseItems.length || 1)));
  }, [baseItems.length]);

  const middleRepetition = Math.floor(repetitionCount / 2);

  const spotlightItems: SpotlightItem[] = useMemo(() => {
    if (baseItems.length === 0) return [];

    const items: SpotlightItem[] = [];
    for (let r = 0; r < repetitionCount; r++) {
      baseItems.forEach((base, baseIndex) => {
        items.push({
          ...base,
          originalId: `base-${baseIndex}`,
          id: `spotlight-r${r}-i${baseIndex}`,
        });
      });
    }
    return items;
  }, [baseItems, repetitionCount]);

  // Handle silent boundary reset for infinite looping in both directions
  const handleScrollSettle = useCallback(
    (targetIdx?: number) => {
      if (baseItems.length === 0) return;
      const N = baseItems.length || 1;
      const currentIdx = typeof targetIdx === 'number' ? targetIdx : activeIndexRef.current;
      const logicalIdx = ((currentIdx % N) + N) % N;

      const minSafeIdx = 2 * N;
      const maxSafeIdx = (repetitionCount - 2) * N;

      if (currentIdx < minSafeIdx || currentIdx >= maxSafeIdx) {
        const normalizedIdx = middleRepetition * N + logicalIdx;
        scrollListToOffset(normalizedIdx * ITEM_SIZE, false);
        scrollX.setValue(normalizedIdx * ITEM_SIZE);
        activeIndexRef.current = normalizedIdx;
        setActiveIndex(normalizedIdx);
      } else {
        activeIndexRef.current = currentIdx;
        setActiveIndex(currentIdx);
      }
    },
    [baseItems.length, middleRepetition, repetitionCount, scrollListToOffset, scrollX]
  );

  const handleScrollSettleRef = useRef(handleScrollSettle);
  handleScrollSettleRef.current = handleScrollSettle;

  // Autoplay management
  const stopAutoplay = useCallback(() => {
    if (autoplayTimerRef.current) {
      clearInterval(autoplayTimerRef.current);
      autoplayTimerRef.current = null;
    }
  }, []);

  const startAutoplay = useCallback(() => {
    stopAutoplay();
    if (baseItems.length === 0 || reduceMotion) return;

    autoplayTimerRef.current = setInterval(() => {
      if (isInteractingRef.current) return;

      const nextIndex = activeIndexRef.current + 1;
      scrollListToOffset(nextIndex * ITEM_SIZE, true);
      activeIndexRef.current = nextIndex;
      setActiveIndex(nextIndex);

      setTimeout(() => {
        if (!isInteractingRef.current) {
          handleScrollSettleRef.current(nextIndex);
        }
      }, 450);
    }, AUTOPLAY_INTERVAL);
  }, [baseItems.length, reduceMotion, scrollListToOffset, stopAutoplay]);

  // Initial scroll position setup
  const initialScrollDone = useRef(false);
  useEffect(() => {
    if (baseItems.length > 0 && !initialScrollDone.current) {
      initialScrollDone.current = true;
      const initialIndex = middleRepetition * baseItems.length;
      requestAnimationFrame(() => {
        scrollListToOffset(initialIndex * ITEM_SIZE, false);
        scrollX.setValue(initialIndex * ITEM_SIZE);
        setActiveIndex(initialIndex);
        activeIndexRef.current = initialIndex;
      });
    }
  }, [baseItems.length, middleRepetition, scrollListToOffset, scrollX]);

  // Start autoplay on mount / when items update
  useEffect(() => {
    startAutoplay();
    return () => stopAutoplay();
  }, [startAutoplay, stopAutoplay]);

  // Real-time active index sync via scroll listener
  useEffect(() => {
    const listenerId = scrollX.addListener(({ value }) => {
      if (baseItems.length === 0) return;
      const idx = Math.round(value / ITEM_SIZE);
      if (idx !== activeIndexRef.current && idx >= 0 && idx < spotlightItems.length) {
        activeIndexRef.current = idx;
        setActiveIndex(idx);
      }
    });
    return () => {
      scrollX.removeListener(listenerId);
    };
  }, [baseItems.length, spotlightItems.length, scrollX]);

  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
        useNativeDriver: true,
      }),
    [scrollX]
  );

  const onMomentumScrollEnd = useCallback(
    (e: any) => {
      const offsetX = e.nativeEvent.contentOffset.x;
      const index = Math.round(offsetX / ITEM_SIZE);
      isInteractingRef.current = false;
      handleScrollSettleRef.current(index);
      startAutoplay();
    },
    [startAutoplay]
  );

  const onScrollEndDrag = useCallback(
    (e: any) => {
      if (!e.nativeEvent.velocity || Math.abs(e.nativeEvent.velocity.x) < 0.1) {
        isInteractingRef.current = false;
        const offsetX = e.nativeEvent.contentOffset.x;
        const index = Math.round(offsetX / ITEM_SIZE);
        handleScrollSettleRef.current(index);
        startAutoplay();
      }
    },
    [startAutoplay]
  );

  const toggleBookmark = useCallback((originalId: string, event: any) => {
    event.stopPropagation();
    setBookmarkedIds((prev) => ({
      ...prev,
      [originalId]: !prev[originalId],
    }));
  }, []);

  const handleDotPress = useCallback(
    (targetDotIdx: number) => {
      if (baseItems.length <= 1) return;
      stopAutoplay();

      const currentLogical =
        ((activeIndexRef.current % baseItems.length) + baseItems.length) % baseItems.length;
      let diff = targetDotIdx - currentLogical;
      if (diff > baseItems.length / 2) diff -= baseItems.length;
      if (diff < -baseItems.length / 2) diff += baseItems.length;

      const targetListIndex = activeIndexRef.current + diff;
      scrollListToOffset(targetListIndex * ITEM_SIZE, true);
      activeIndexRef.current = targetListIndex;
      setActiveIndex(targetListIndex);

      setTimeout(() => {
        handleScrollSettleRef.current(targetListIndex);
        startAutoplay();
      }, 450);
    },
    [baseItems.length, scrollListToOffset, startAutoplay, stopAutoplay]
  );

  if (spotlightItems.length === 0) {
    return null;
  }

  const activeItem = spotlightItems[activeIndex] || spotlightItems[0];
  const activeDotIndex =
    baseItems.length > 0
      ? ((activeIndex % baseItems.length) + baseItems.length) % baseItems.length
      : 0;

  return (
    <View style={styles.container}>
      {/* Section Header: Title + See all */}
      <View style={styles.headerBlock}>
        <View style={styles.titleRow}>
          <Ionicons name="sparkles" size={18} color="#F59E0B" />
          <Text style={styles.sectionTitle} numberOfLines={1}>
            In the Spotlight
          </Text>
        </View>
        {onPressSeeAll && (
          <TouchableOpacity
            onPress={onPressSeeAll}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.seeAllBtn}
          >
            <Text style={styles.seeAllText}>See all</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Cover-flow Poster Carousel */}
      <Animated.FlatList
        ref={flatListRef as any}
        data={spotlightItems}
        keyExtractor={(item) => item.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={ITEM_SIZE}
        decelerationRate="fast"
        contentContainerStyle={{
          paddingLeft: SIDE_PADDING,
          paddingRight: SIDE_PADDING - CARD_SPACING,
        }}
        scrollEnabled={spotlightItems.length > 1}
        onScroll={onScroll}
        onScrollBeginDrag={() => {
          isInteractingRef.current = true;
          stopAutoplay();
        }}
        onScrollEndDrag={onScrollEndDrag}
        onMomentumScrollEnd={onMomentumScrollEnd}
        scrollEventThrottle={16}
        onTouchStart={() => {
          isInteractingRef.current = true;
          stopAutoplay();
        }}
        onTouchEnd={() => {
          isInteractingRef.current = false;
          startAutoplay();
        }}
        getItemLayout={(_data, index) => ({
          length: ITEM_SIZE,
          offset: ITEM_SIZE * index,
          index,
        })}
        renderItem={({ item, index }) => {
          const inputRange = [
            (index - 1) * ITEM_SIZE,
            index * ITEM_SIZE,
            (index + 1) * ITEM_SIZE,
          ];

          const scale = reduceMotion
            ? 1
            : scrollX.interpolate({
                inputRange,
                outputRange: [0.88, 1, 0.88],
                extrapolate: 'clamp',
              });

          const opacity = reduceMotion
            ? 1
            : scrollX.interpolate({
                inputRange,
                outputRange: [0.72, 1, 0.72],
                extrapolate: 'clamp',
              });

          const isBookmarked = !!bookmarkedIds[item.originalId];
          const isCenter = index === activeIndex;

          return (
            <Animated.View
              style={[
                styles.cardWrapper,
                {
                  transform: [{ scale }],
                  opacity,
                },
              ]}
            >
              <TouchableOpacity
                style={styles.card}
                onPress={() => {
                  if (isCenter) {
                    if (item.rawActivity) {
                      onPressActivity(item.rawActivity);
                    }
                  } else {
                    stopAutoplay();
                    scrollListToOffset(index * ITEM_SIZE, true);
                    activeIndexRef.current = index;
                    setActiveIndex(index);
                    setTimeout(() => {
                      handleScrollSettleRef.current(index);
                      startAutoplay();
                    }, 450);
                  }
                }}
                activeOpacity={0.92}
              >
                {/* Poster Artwork */}
                <Image
                  source={typeof item.imageUrl === 'string' ? { uri: item.imageUrl } : item.imageUrl}
                  style={styles.posterImage}
                />

                {/* Top-Left Date Pill */}
                <View style={styles.topBadgePill}>
                  <Text style={styles.topBadgeText}>{item.badgeText}</Text>
                </View>

                {/* Top-Right Bookmark Button */}
                <TouchableOpacity
                  style={styles.bookmarkButton}
                  onPress={(e) => toggleBookmark(item.originalId, e)}
                  activeOpacity={0.7}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                    size={17}
                    color={isBookmarked ? colors.accent : '#FFFFFF'}
                  />
                </TouchableOpacity>
              </TouchableOpacity>
            </Animated.View>
          );
        }}
      />

      {/* Centered Title */}
      <Text style={[styles.activeTitle, { color: colors.textPrimary }]} numberOfLines={1}>
        {activeItem?.title}
      </Text>

      {/* Centered Description */}
      <Text style={[styles.activeDescription, { color: colors.textSecondary }]} numberOfLines={2}>
        {activeItem?.description}
      </Text>

      {/* Pagination Indicator Dots */}
      <View style={styles.paginationRow}>
        {baseItems.map((_, dotIdx) => {
          const isActive = dotIdx === activeDotIndex;
          return (
            <TouchableOpacity
              key={dotIdx}
              onPress={() => handleDotPress(dotIdx)}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              style={[
                styles.paginationDot,
                isActive
                  ? [styles.paginationDotActive, { backgroundColor: colors.accent }]
                  : [
                      styles.paginationDotInactive,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255, 255, 255, 0.2)'
                          : 'rgba(0, 0, 0, 0.15)',
                      },
                    ],
              ]}
            />
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing[6],
    backgroundColor: '#050505',
  },
  headerBlock: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing[4],
    marginBottom: 14,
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
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: -0.4,
  },
  seeAllBtn: {
    flexShrink: 0,
  },
  seeAllText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#F59E0B',
  },
  cardWrapper: {
    width: CARD_WIDTH,
    marginRight: CARD_SPACING,
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 20,
    backgroundColor: '#191919',
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#222222',
  },
  posterImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  topBadgePill: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(25, 25, 25, 0.88)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  topBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  bookmarkButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: 'rgba(25, 25, 25, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  activeTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 14,
    letterSpacing: -0.3,
    paddingHorizontal: 24,
  },
  activeDescription: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#999999',
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 4,
    paddingHorizontal: 28,
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
    gap: 6,
  },
  paginationDot: {
    height: 3.5,
    borderRadius: 2,
  },
  paginationDotActive: {
    width: 20,
    backgroundColor: '#849B42',
  },
  paginationDotInactive: {
    width: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
});
