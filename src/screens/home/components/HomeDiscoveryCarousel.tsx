// HomeDiscoveryCarousel — Section 1: Hero Discovery Carousel
// Shows EXACTLY ONE card at a time with 16px margins from screen edges and ZERO peeking of adjacent cards.
// Automatically advances smoothly every 5 seconds. Manual swipe resets the 5-second countdown.
// Clean timer management with full cleanup on unmount.
// Loops back to index 0 after final card.

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  FlatList,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, FontFamily, Spacing, Radii } from '../../../theme';
import type { ActivityWithDetails } from '../../../types/database';
import type { RewardPartner } from '../../../types/rewards';
import type { CommunityWithDetails } from '../../../types/community';
import type { HomeHobbyRecommendation } from '../../../types/home';
import { getHobbyImageUrl } from '../../../constants/images';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH - 32; // 16px margins on left and right
const CARD_HEIGHT = 204; // Visual hero height (in 190–220px range)
const AUTO_SLIDE_INTERVAL = 5000; // 5 seconds

export interface DiscoverySlide {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  ctaText: string;
  imageUrl: string;
  onPress: () => void;
}

interface HomeDiscoveryCarouselProps {
  activities?: ActivityWithDetails[];
  turfPartners?: RewardPartner[];
  communities?: CommunityWithDetails[];
  hobbyRecommendations?: HomeHobbyRecommendation[];
  currentUserId?: string;
  onPressActivity: (activity: ActivityWithDetails) => void;
  onPressTurf: (partner: RewardPartner) => void;
  onPressCommunity: (community: CommunityWithDetails) => void;
  onPressHobby: (hobbyId: string, hobbyName: string) => void;
  onPressExplore: () => void;
}

function formatTimeShort(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
    const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (isToday) return `Today · ${time}`;
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const isTomorrow =
      d.getDate() === tomorrow.getDate() &&
      d.getMonth() === tomorrow.getMonth() &&
      d.getFullYear() === tomorrow.getFullYear();
    if (isTomorrow) return `Tomorrow · ${time}`;
    const day = d.toLocaleDateString([], { weekday: 'short' });
    return `${day} · ${time}`;
  } catch {
    return 'Upcoming';
  }
}

export const HomeDiscoveryCarousel = React.memo(function HomeDiscoveryCarousel({
  activities = [],
  turfPartners = [],
  communities = [],
  hobbyRecommendations = [],
  currentUserId,
  onPressActivity,
  onPressTurf,
  onPressCommunity,
  onPressHobby,
}: HomeDiscoveryCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(0);
  activeIndexRef.current = activeIndex;

  const flatListRef = useRef<FlatList<DiscoverySlide>>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  // Compile strictly real discovery slides without fake claims, prices, or demo placeholders
  const slides = useMemo<DiscoverySlide[]>(() => {
    const list: DiscoverySlide[] = [];

    // 1. Upcoming real activity (not user's own, not joined, open spots)
    const eligibleActivity = activities.find((a) => {
      if (a.status !== 'open') return false;
      if (new Date(a.scheduled_at).getTime() <= Date.now()) return false;
      if (currentUserId && a.creator_id === currentUserId) return false;
      if (a.is_user_joined) return false;
      return true;
    });

    if (eligibleActivity) {
      const hobbyName = eligibleActivity.hobby?.name || eligibleActivity.title;
      const titleShort =
        eligibleActivity.title.length > 26
          ? `${eligibleActivity.title.slice(0, 24)}...`
          : eligibleActivity.title;
      const timeStr = formatTimeShort(eligibleActivity.scheduled_at);
      const locStr = eligibleActivity.location_name || 'Nearby Venue';

      list.push({
        id: `act_${eligibleActivity.id}`,
        badge: 'NEW ACTIVITY',
        title: titleShort,
        subtitle: `${timeStr} · ${locStr}`,
        ctaText: 'View Activity →',
        imageUrl: getHobbyImageUrl(hobbyName, eligibleActivity.title),
        onPress: () => onPressActivity(eligibleActivity),
      });
    }

    // 2. Real verified Turf / Court partner (no demo, no fake prices)
    const realPartner = turfPartners.find(
      (p) => !p.is_demo && p.is_active !== false && p.venue_name
    );
    if (realPartner) {
      const sport = realPartner.sports?.[0] || 'Badminton';
      const venueShort =
        realPartner.venue_name.length > 26
          ? `${realPartner.venue_name.slice(0, 24)}...`
          : realPartner.venue_name;
      const subtitle = [
        realPartner.location_city || 'Bengaluru',
        sport,
      ].filter(Boolean).join(' · ');

      list.push({
        id: `turf_${realPartner.id || realPartner.venue_name}`,
        badge: 'TURF & COURTS',
        title: venueShort,
        subtitle: subtitle || 'Book a court near you',
        ctaText: 'Book a Court →',
        imageUrl:
          realPartner.photos?.[0] || getHobbyImageUrl(sport),
        onPress: () => onPressTurf(realPartner),
      });
    }

    // 3. Featured real Community Circle
    if (communities.length > 0) {
      const comm = communities[0];
      const hobby = comm.hobby?.name || 'Community';
      const commTitle =
        comm.name.length > 26 ? `${comm.name.slice(0, 24)}...` : comm.name;
      const memberCount = comm.member_count ?? 1;

      list.push({
        id: `comm_${comm.id}`,
        badge: 'COMMUNITY CIRCLE',
        title: commTitle,
        subtitle: `${memberCount} member${memberCount === 1 ? '' : 's'} · ${hobby}`,
        ctaText: 'View Circle →',
        imageUrl: comm.cover_url || comm.avatar_url || getHobbyImageUrl(hobby),
        onPress: () => onPressCommunity(comm),
      });
    }

    // 4. Hobby Opportunity (Explore something new based on user's interests)
    if (hobbyRecommendations.length > 0) {
      const rec = hobbyRecommendations[0];
      const hobbyName = rec.hobby.name;

      list.push({
        id: `hobby_${rec.hobby.id}`,
        badge: 'DISCOVER HOBBY',
        title: `Try ${hobbyName}`,
        subtitle: 'Active players and groups nearby',
        ctaText: 'Explore →',
        imageUrl: getHobbyImageUrl(hobbyName),
        onPress: () => onPressHobby(rec.hobby.id, hobbyName),
      });
    }

    return list;
  }, [
    activities,
    turfPartners,
    communities,
    hobbyRecommendations,
    currentUserId,
    onPressActivity,
    onPressTurf,
    onPressCommunity,
    onPressHobby,
  ]);

  // Robust, safe 5-second auto-slide interval
  const startAutoSlide = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (slides.length <= 1) return;

    timerRef.current = setInterval(() => {
      if (!isMountedRef.current) return;
      const nextIndex = (activeIndexRef.current + 1) % slides.length;
      flatListRef.current?.scrollToOffset({
        offset: nextIndex * SCREEN_WIDTH,
        animated: true,
      });
      setActiveIndex(nextIndex);
      activeIndexRef.current = nextIndex;
    }, AUTO_SLIDE_INTERVAL);
  }, [slides.length]);

  useEffect(() => {
    startAutoSlide();
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [startAutoSlide]);

  const handleScrollBeginDrag = useCallback(() => {
    // Pause auto-slide while user is actively swiping
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const handleMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = e.nativeEvent.contentOffset.x;
      const index = Math.round(offsetX / SCREEN_WIDTH);
      if (index >= 0 && index < slides.length) {
        setActiveIndex(index);
        activeIndexRef.current = index;
      }
      // Restart the 5-second countdown timer from current index
      startAutoSlide();
    },
    [slides.length, startAutoSlide]
  );

  // Section 10: EMPTY STATE — if zero legitimate items, return null completely
  if (slides.length === 0) return null;

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={slides}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        snapToInterval={SCREEN_WIDTH}
        snapToAlignment="center"
        decelerationRate="fast"
        getItemLayout={(_data, index) => ({
          length: SCREEN_WIDTH,
          offset: SCREEN_WIDTH * index,
          index,
        })}
        onScrollBeginDrag={handleScrollBeginDrag}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.slidePage}>
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.92}
              onPress={item.onPress}
              accessible={true}
              accessibilityLabel={`${item.badge}: ${item.title}. ${item.subtitle}. ${item.ctaText}`}
              accessibilityRole="button"
            >
              {/* Background Image */}
              <Image source={{ uri: item.imageUrl }} style={styles.cardImage} />

              {/* Gradient Overlay for text readability */}
              <LinearGradient
                colors={['rgba(17, 24, 39, 0.15)', 'rgba(17, 24, 39, 0.88)']}
                locations={[0.2, 0.95]}
                style={styles.gradient}
              />

              {/* Badge */}
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{item.badge}</Text>
              </View>

              {/* Bottom Content */}
              <View style={styles.content}>
                <View style={styles.textCol}>
                  <Text style={styles.title} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.subtitle} numberOfLines={1}>
                    {item.subtitle}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.ctaButton}
                  activeOpacity={0.8}
                  onPress={item.onPress}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel={item.ctaText}
                >
                  <Text style={styles.ctaButtonText}>{item.ctaText}</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </View>
        )}
      />

      {/* Pagination Dots (Only shown when >1 slide) */}
      {slides.length > 1 && (
        <View style={styles.paginationRow}>
          {slides.map((_, idx) => (
            <View
              key={idx}
              style={[
                styles.dot,
                idx === activeIndex ? styles.dotActive : styles.dotInactive,
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginTop: Spacing[2],
    marginBottom: Spacing[4],
  },
  listContent: {
    paddingHorizontal: 0,
  },
  slidePage: {
    width: SCREEN_WIDTH,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: Radii.card, // 14px
    overflow: 'hidden',
    backgroundColor: Colors.neutral.gray800,
    position: 'relative',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  cardImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  gradient: {
    ...StyleSheet.absoluteFill,
  },
  badge: {
    position: 'absolute',
    top: 14,
    left: 14,
    backgroundColor: 'rgba(17, 24, 39, 0.65)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.chip,
  },
  badgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  content: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
  },
  textCol: {
    flex: 1,
    paddingRight: 6,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 19,
    lineHeight: 24,
    color: '#FFFFFF',
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  subtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    lineHeight: 17,
    color: '#E2E8F0',
  },
  ctaButton: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  ctaButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#F5F7FA',
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  dot: {
    height: 5,
    borderRadius: 2.5,
  },
  dotActive: {
    width: 18,
    backgroundColor: '#F5F7FA',
  },
  dotInactive: {
    width: 5,
    backgroundColor: '#1E2330',
  },
});
