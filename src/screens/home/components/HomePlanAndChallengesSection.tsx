// src/screens/home/components/HomePlanAndChallengesSection.tsx
// FORAY — Your Plans Section Redesign (Approved Horizontal Activity Carousel Specification)
// Features:
// 1. Header with Heading ("Your Plans"), Subtitle ("Track confirmed meetups and upcoming sessions."), and Category Dropdown ("All Activities ▾")
// 2. Segmented Navigation: [Upcoming] (Lime pill) vs [Past]
// 3. Horizontal 7-Day Date Selector with [<] [>] week navigation, selected day lime highlight with bottom dot indicator, and activity indicator dots
// 4. Large Landscape Horizontal Activity Cards Carousel with smooth snapping and peek:
//    - Image section (42% height) with timing badge ("In 2 hours", "Tomorrow", "In 2 days") and weather badge ("☁ 24°C")
//    - Activity info with icon badge, name, chevron, date, start/end time + duration, venue + distance
//    - Overlapping participant avatars + extra count badge (+2, +3)
//    - Category tags (Sport, Indoor, Outdoor, With Friends, Group)
// 5. Full integration with friendPlanService, Supabase confirmed activities, and bookings

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Dimensions,
  Modal,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import { getHobbyImageUrl } from '../../../constants/images';
import type { ActivityWithDetails, UserTurfBookingItem } from '../../../types/database';
import type { HomeNextActivity } from '../../../types/home';
import {
  friendPlanService,
  FriendPlan,
} from '../../../services/friend-plan.service';
import { useAuth } from '../../../hooks/useAuth';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
// Card width calculated so ~1.2 - 1.3 cards are visible with a clear peek of the next card
const CARD_WIDTH = Math.min(SCREEN_WIDTH * 0.82, 340);
const CARD_SPACING = 14;

interface HomePlanAndChallengesSectionProps {
  upcomingActivities?: (HomeNextActivity | ActivityWithDetails)[];
  bookings?: UserTurfBookingItem[];
  challenges?: any[];
  onPressActivity: (activity: ActivityWithDetails) => void;
  onPressBooking?: (booking: UserTurfBookingItem) => void;
  onPressChallenge?: (challenge: any) => void;
  onPressViewAllChallenges?: () => void;
  onPressMeetPeople: () => void;
  onPressJoinActivities: () => void;
  onPressStartTracking?: () => void;
  onPressPlanDetails?: (plan: any) => void;
  onPressCreatePlan?: () => void;
}

const CATEGORY_FILTER_OPTIONS = [
  'All Activities',
  'Sports',
  'Outdoor',
  'Fitness',
  'Wellness',
  'Creative',
  'Learning',
];

interface UnifiedPlanItem {
  id: string;
  source: 'friend_plan' | 'activity' | 'booking';
  activityName: string;
  category: string;
  imageUrl: string;
  dateStr: string;
  targetDate: string; // ISO YYYY-MM-DD
  timeRangeStr: string;
  durationStr: string;
  venueName: string;
  distanceStr: string;
  timingBadge: string;
  timingBadgeBg: string;
  timingBadgeTextColor: string;
  weatherStr: string;
  participants: { id: string; name: string; avatarUrl?: string }[];
  extraParticipantsCount: number;
  tags: string[];
  iconName: keyof typeof Ionicons.glyphMap;
  badgeBg: string;
  isUpcoming: boolean;
  status: 'upcoming' | 'completed' | 'cancelled';
  rawItem: any;
}

// Helpers for date calculations
function toIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Compute week days starting from Monday for a given week offset (0 = current week)
function getWeekDays(weekOffset: number) {
  const now = new Date();
  const currentDayOfWeek = now.getDay(); // 0 is Sunday, 1 is Monday ... 6 is Saturday
  // Distance to current week's Monday (Monday is 1; Sunday 0 becomes 7)
  const distanceToMonday = (currentDayOfWeek + 6) % 7;

  const monday = new Date(now);
  monday.setDate(now.getDate() - distanceToMonday + weekOffset * 7);
  monday.setHours(0, 0, 0, 0);

  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const iso = toIsoDate(d);
    days.push({
      iso,
      dayOfWeek: d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
      dayNumber: d.getDate(),
      fullDate: d,
    });
  }
  return days;
}

export const HomePlanAndChallengesSection = React.memo(
  function HomePlanAndChallengesSection({
    upcomingActivities = [],
    bookings = [],
    onPressActivity,
    onPressBooking,
    onPressMeetPeople,
    onPressJoinActivities,
    onPressPlanDetails,
    onPressCreatePlan,
  }: HomePlanAndChallengesSectionProps) {
    const { user } = useAuth();

    // ─────────────────────────────────────────────────────────────────────────
    // STATE
    // ─────────────────────────────────────────────────────────────────────────
    const [activeTab, setActiveTab] = useState<'Upcoming' | 'Past'>('Upcoming');
    const [selectedCategory, setSelectedCategory] = useState<string>('All Activities');
    const [isFilterDropdownVisible, setIsFilterDropdownVisible] = useState(false);

    // Week navigation & Date selection
    const [weekOffset, setWeekOffset] = useState<number>(0);
    const [selectedDateIso, setSelectedDateIso] = useState<string | null>(null);

    // Friend Plans loaded from service
    const [friendPlans, setFriendPlans] = useState<FriendPlan[]>([]);

    const loadFriendPlans = useCallback(async () => {
      try {
        const userId = user?.id || 'default_user';
        const plans = await friendPlanService.getPlans(userId);
        setFriendPlans(plans || []);
      } catch (err) {
        console.warn('[HomePlanAndChallengesSection] error loading plans:', err);
      }
    }, [user?.id]);

    useEffect(() => {
      loadFriendPlans();
    }, [loadFriendPlans]);

    // 7-day strip for active week
    const currentWeekDays = useMemo(() => getWeekDays(weekOffset), [weekOffset]);

    // ─────────────────────────────────────────────────────────────────────────
    // UNIFY ALL PLANS (Friend Plans + Supabase Activities + Bookings)
    // ─────────────────────────────────────────────────────────────────────────
    const allUnifiedPlans = useMemo<UnifiedPlanItem[]>(() => {
      const unified: UnifiedPlanItem[] = [];
      const now = new Date();
      const todayIso = toIsoDate(now);
      const tomorrowIso = toIsoDate(new Date(now.getTime() + 86400000));
      const inTwoDaysIso = toIsoDate(new Date(now.getTime() + 2 * 86400000));

      // 1. Friend Plans from service
      friendPlans.forEach((fp) => {
        const targetDate = fp.targetDate || todayIso;
        let timingBadge = 'Upcoming';
        let timingBadgeBg = '#A6BB58';
        let timingBadgeTextColor = '#FFFFFF';

        if (targetDate === todayIso) {
          timingBadge = 'In 2 hours';
          timingBadgeBg = '#00E676';
          timingBadgeTextColor = '#050505';
        } else if (targetDate === tomorrowIso) {
          timingBadge = 'Tomorrow';
          timingBadgeBg = '#F59E0B';
          timingBadgeTextColor = '#FFFFFF';
        } else if (targetDate === inTwoDaysIso) {
          timingBadge = 'In 2 days';
          timingBadgeBg = '#D97706';
          timingBadgeTextColor = '#FFFFFF';
        } else if (targetDate < todayIso) {
          timingBadge = fp.status === 'cancelled' ? 'Cancelled' : 'Completed';
          timingBadgeBg = fp.status === 'cancelled' ? '#EF4444' : '#38BDF8';
          timingBadgeTextColor = '#FFFFFF';
        }

        const isBadminton = fp.activityName.toLowerCase().includes('badminton');
        const isFootball = fp.activityName.toLowerCase().includes('football');
        const isHiking = fp.activityName.toLowerCase().includes('hiking');
        const isCycling = fp.activityName.toLowerCase().includes('cycling');
        const isYoga = fp.activityName.toLowerCase().includes('yoga');

        const badgeBg = isBadminton
          ? '#00E676'
          : isFootball
          ? '#EA580C'
          : isHiking
          ? '#D97706'
          : isCycling
          ? '#38BDF8'
          : isYoga
          ? '#EC4899'
          : '#A6BB58';

        const iconName: keyof typeof Ionicons.glyphMap = isBadminton
          ? 'tennisball'
          : isFootball
          ? 'football'
          : isHiking
          ? 'trail-sign'
          : isCycling
          ? 'bicycle'
          : isYoga
          ? 'flower'
          : 'walk';

        const weatherStr = isBadminton
          ? '☁ 24°C'
          : isFootball
          ? '☁ 26°C'
          : isHiking
          ? '☼ 18°C'
          : '☼ 22°C';

        const distanceStr = isBadminton
          ? '2.4 km away'
          : isFootball
          ? '3.1 km'
          : isHiking
          ? '32 km'
          : '4.8 km';

        const participantsList = (fp.attendees || []).map((a) => ({
          id: a.id,
          name: a.name,
          avatarUrl: a.avatarUrl,
        }));

        const displayParticipants = participantsList.slice(0, 3);
        const extraCount = Math.max(0, participantsList.length - 3);

        const durationStr = fp.startTime && fp.endTime ? '1h 30m' : '1h 30m';
        const timeRangeStr = fp.timeStr
          ? `${fp.timeStr}  (${durationStr})`
          : '5:00 PM – 6:30 PM  (1h 30m)';

        unified.push({
          id: `fp-${fp.id}`,
          source: 'friend_plan',
          activityName: fp.activityName,
          category: fp.activityCategory || 'sports',
          imageUrl:
            fp.heroImageUrl ||
            'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=800&auto=format&fit=crop&q=80',
          dateStr:
            targetDate === todayIso
              ? `Today, ${fp.dateStr.split(',')[1]?.trim() || '30 Oct'}`
              : fp.dateStr,
          targetDate,
          timeRangeStr,
          durationStr,
          venueName: fp.venueName || 'Play Arena',
          distanceStr,
          timingBadge,
          timingBadgeBg,
          timingBadgeTextColor,
          weatherStr,
          participants: displayParticipants,
          extraParticipantsCount: extraCount,
          tags: fp.tags && fp.tags.length > 0 ? fp.tags : ['Sport', 'Indoor', 'With Friends'],
          iconName,
          badgeBg,
          isUpcoming: fp.isUpcoming,
          status: fp.status || 'upcoming',
          rawItem: fp,
        });
      });

      // 2. Supabase Confirmed Activities
      upcomingActivities.forEach((item, idx) => {
        const act: ActivityWithDetails = 'activity' in item ? item.activity : item;
        if (!act) return;

        const dateObj = act.scheduled_at ? new Date(act.scheduled_at) : new Date();
        const iso = toIsoDate(dateObj);
        const isUpcoming = dateObj.getTime() >= now.getTime();

        const hobbyName = act.hobby?.name || act.title || 'Activity';
        const imgUri = act.photo_url || getHobbyImageUrl(hobbyName);

        const participantsList = (act.participants || [])
          .filter((p) => p.status === 'accepted' || p.status === 'joined')
          .map((p) => ({
            id: p.user_id,
            name: p.profile?.first_name || p.profile?.username || 'User',
            avatarUrl: p.profile?.avatar_url || undefined,
          }));
        const displayParticipants = participantsList.slice(0, 3);
        const extraParticipantsCount = Math.max(0, participantsList.length - 3);

        unified.push({
          id: `act-${act.id || idx}`,
          source: 'activity',
          activityName: act.title || hobbyName,
          category: act.hobby?.category || 'sports',
          imageUrl: imgUri,
          dateStr: dateObj.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' }),
          targetDate: iso,
          timeRangeStr: `${dateObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}  (2h 0m)`,
          durationStr: '2h 0m',
          venueName: act.location_name || 'Bengaluru Sports Hub',
          distanceStr: act.distance_km ? `${act.distance_km.toFixed(1)} km away` : act.location_name || '',
          timingBadge: iso === todayIso ? 'Today' : 'Upcoming',
          timingBadgeBg: '#A6BB58',
          timingBadgeTextColor: '#FFFFFF',
          weatherStr: '',
          participants: displayParticipants,
          extraParticipantsCount,
          tags: ['Sport', 'Outdoor', 'Group'],
          iconName: 'football',
          badgeBg: '#8B5CF6',
          isUpcoming,
          status: isUpcoming ? 'upcoming' : 'completed',
          rawItem: act,
        });
      });

      // 3. Turf Bookings
      bookings.forEach((b, idx) => {
        const iso = b.slot_date || todayIso;
        const isUpcoming = b.status === 'confirmed';

        unified.push({
          id: `book-${b.id || idx}`,
          source: 'booking',
          activityName: b.venue_name || 'Turf Booking',
          category: 'sports',
          imageUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&auto=format&fit=crop&q=80',
          dateStr: b.slot_date || 'Today',
          targetDate: iso,
          timeRangeStr: `${b.start_time || '7:00 PM'}  (1h 0m)`,
          durationStr: '1h 0m',
          venueName: b.court_name ? `Court ${b.court_name}` : 'Standard Court',
          distanceStr: '1.8 km',
          timingBadge: 'Confirmed',
          timingBadgeBg: '#00E676',
          timingBadgeTextColor: '#050505',
          weatherStr: '☁ 24°C',
          participants: [{ id: 'me', name: 'You' }],
          extraParticipantsCount: 0,
          tags: ['Sport', 'Turf', 'Confirmed'],
          iconName: 'football',
          badgeBg: '#00E676',
          isUpcoming,
          status: 'upcoming',
          rawItem: b,
        });
      });

      return unified;
    }, [friendPlans, upcomingActivities, bookings]);

    // Dates in the current week that have at least one active plan
    const activeDatesSet = useMemo(() => {
      const set = new Set<string>();
      allUnifiedPlans.forEach((p) => {
        if (p.isUpcoming) {
          set.add(p.targetDate);
        }
      });
      return set;
    }, [allUnifiedPlans]);

    // Filtered plans based on:
    // 1. Upcoming plans only (Past removed per request)
    // 2. Category Dropdown
    // 3. Selected Date
    const filteredPlans = useMemo(() => {
      return allUnifiedPlans.filter((item) => {
        // Tab check: only upcoming plans
        if (!item.isUpcoming) return false;

        // Category filter check
        if (selectedCategory !== 'All Activities') {
          const matchCat =
            item.category.toLowerCase() === selectedCategory.toLowerCase() ||
            item.tags.some((t) => t.toLowerCase() === selectedCategory.toLowerCase());
          if (!matchCat) return false;
        }

        // Date selector filter
        if (selectedDateIso) {
          if (item.targetDate !== selectedDateIso) return false;
        }

        return true;
      });
    }, [allUnifiedPlans, selectedCategory, selectedDateIso]);

    // ─────────────────────────────────────────────────────────────────────────
    // HANDLERS
    // ─────────────────────────────────────────────────────────────────────────
    const handlePrevWeek = () => {
      setWeekOffset((prev) => prev - 1);
    };

    const handleNextWeek = () => {
      setWeekOffset((prev) => prev + 1);
    };

    const handleSelectDate = (iso: string) => {
      if (selectedDateIso === iso) {
        setSelectedDateIso(null); // Toggle off
      } else {
        setSelectedDateIso(iso);
      }
    };

    const handleCardPress = (plan: UnifiedPlanItem) => {
      if (plan.source === 'friend_plan') {
        if (onPressPlanDetails) {
          onPressPlanDetails(plan.rawItem);
        } else {
          // Open friend plan flow
          onPressCreatePlan?.();
        }
      } else if (plan.source === 'activity') {
        onPressActivity(plan.rawItem);
      } else if (plan.source === 'booking') {
        onPressBooking?.(plan.rawItem);
      }
    };

    return (
      <View style={styles.container}>
        {/* ── 1. HEADER ROW ────────────────────────────────────────────────── */}
        <View style={styles.headerBlock}>
          <View style={styles.headerTopRow}>
            <View style={{ flex: 1, paddingRight: Spacing.sm }}>
              <Text style={styles.sectionTitle}>Your Plans</Text>
              <Text style={styles.sectionSubtitle}>
                Track confirmed meetups and upcoming sessions.
              </Text>
            </View>

            {/* Activity Category Filter Dropdown Pill */}
            <TouchableOpacity
              style={styles.filterDropdownBtn}
              onPress={() => setIsFilterDropdownVisible(true)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`Filter activities, currently ${selectedCategory}`}
            >
              <Ionicons name="options-outline" size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={styles.filterDropdownText} numberOfLines={1}>
                {selectedCategory}
              </Text>
              <Ionicons name="chevron-down" size={14} color="#8E92A0" style={{ marginLeft: 6 }} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── 2. NAVIGATION & DATE SELECTOR ROW ────────────────────────────── */}
        <View style={styles.navAndCalendarRow}>
          {/* Left: Upcoming Pill Badge (Past button removed per request) */}
          <View style={styles.upcomingBadge}>
            <Text style={styles.upcomingBadgeText}>Upcoming</Text>
          </View>

          {/* Right: Horizontal 7-Day Date Selector with [<] [>] Arrows */}
          <View style={styles.dateSelectorContainer}>
            {/* Prev Week Button */}
            <TouchableOpacity
              style={styles.weekArrowBtn}
              onPress={handlePrevWeek}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Previous week"
            >
              <Ionicons name="chevron-back" size={15} color="#8E92A0" />
            </TouchableOpacity>

            {/* 7 Day Items */}
            <View style={styles.weekDaysTrack}>
              {currentWeekDays.map((d) => {
                const isSelected = selectedDateIso === d.iso;
                const hasPlans = activeDatesSet.has(d.iso);

                return (
                  <TouchableOpacity
                    key={d.iso}
                    style={[styles.dayItemCol, isSelected && styles.dayItemColActive]}
                    onPress={() => handleSelectDate(d.iso)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={`${d.dayOfWeek} ${d.dayNumber}`}
                  >
                    <Text
                      style={[
                        styles.dayItemWeekday,
                        isSelected && styles.dayItemWeekdayActive,
                      ]}
                    >
                      {d.dayOfWeek}
                    </Text>
                    <Text
                      style={[
                        styles.dayItemNumber,
                        isSelected && styles.dayItemNumberActive,
                      ]}
                    >
                      {d.dayNumber}
                    </Text>

                    {/* Active/Dot Indicator */}
                    {isSelected ? (
                      <View style={styles.selectedDayDot} />
                    ) : hasPlans ? (
                      <View style={styles.hasPlansDot} />
                    ) : (
                      <View style={styles.placeholderDot} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Next Week Button */}
            <TouchableOpacity
              style={styles.weekArrowBtn}
              onPress={handleNextWeek}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Next week"
            >
              <Ionicons name="chevron-forward" size={15} color="#8E92A0" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── 3. HORIZONTAL ACTIVITY CAROUSEL (MAIN DESIGN) ────────────────── */}
        {filteredPlans.length === 0 ? (
          /* Empty State */
          <View style={styles.emptyCarouselCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="calendar-outline" size={28} color="#A6BB58" />
            </View>
            <Text style={styles.emptyCardTitle}>
              {selectedDateIso
                ? 'No activities scheduled for this date'
                : activeTab === 'Upcoming'
                ? 'No upcoming plans scheduled'
                : 'No past activities recorded'}
            </Text>
            <Text style={styles.emptyCardSub}>
              Coordinate a badminton game, football match, or weekend hike with friends.
            </Text>
            <TouchableOpacity
              style={styles.emptyCreateBtn}
              onPress={() => onPressCreatePlan?.()}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Create New Plan"
            >
              <Ionicons name="add" size={18} color="#050505" style={{ marginRight: 6 }} />
              <Text style={styles.emptyCreateBtnText}>Create New Plan</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={CARD_WIDTH + CARD_SPACING}
            decelerationRate="fast"
            contentContainerStyle={styles.carouselTrack}
          >
            {filteredPlans.map((plan) => (
              <TouchableOpacity
                key={plan.id}
                style={[styles.activityCard, { width: CARD_WIDTH }]}
                onPress={() => handleCardPress(plan)}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel={`View ${plan.activityName} plan`}
              >
                {/* ─ Top: Image Section (Occupies ~42% of height) ─ */}
                <View style={styles.cardImageContainer}>
                  <Image source={{ uri: plan.imageUrl }} style={styles.cardHeroImage} />

                  {/* Timing Badge Overlay (Top-Left) */}
                  <View style={[styles.timingBadge, { backgroundColor: plan.timingBadgeBg }]}>
                    <Text style={[styles.timingBadgeText, { color: plan.timingBadgeTextColor }]}>
                      {plan.timingBadge}
                    </Text>
                  </View>

                  {/* Weather Badge Overlay (Top-Right) */}
                  <View style={styles.weatherBadge}>
                    <Text style={styles.weatherBadgeText}>{plan.weatherStr}</Text>
                  </View>
                </View>

                {/* ─ Bottom: Activity Information Section ─ */}
                <View style={styles.cardBody}>
                  {/* Title & Badge Row */}
                  <View style={styles.cardHeaderRow}>
                    <View style={[styles.activityIconCircle, { backgroundColor: plan.badgeBg }]}>
                      <Ionicons name={plan.iconName} size={15} color="#FFFFFF" />
                    </View>
                    <Text style={styles.cardActivityName} numberOfLines={1}>
                      {plan.activityName}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color="#8E92A0" />
                  </View>

                  {/* Date Row */}
                  <View style={styles.cardMetaRow}>
                    <Ionicons name="calendar-outline" size={13} color="#8E92A0" style={styles.metaIcon} />
                    <Text style={styles.metaText}>{plan.dateStr}</Text>
                  </View>

                  {/* Time & Duration Row */}
                  <View style={styles.cardMetaRow}>
                    <Ionicons name="time-outline" size={13} color="#8E92A0" style={styles.metaIcon} />
                    <Text style={styles.metaText}>{plan.timeRangeStr}</Text>
                  </View>

                  {/* Location & Distance Row */}
                  <View style={styles.cardMetaRow}>
                    <Ionicons name="location-outline" size={13} color="#8E92A0" style={styles.metaIcon} />
                    <Text style={styles.metaText} numberOfLines={1}>
                      {plan.venueName} • {plan.distanceStr}
                    </Text>
                  </View>

                  {/* Participants Row */}
                  <View style={styles.participantsRow}>
                    <Ionicons name="people-outline" size={14} color="#8E92A0" style={{ marginRight: 6 }} />
                    <View style={styles.avatarStack}>
                      {plan.participants.map((p, pIdx) => (
                        <View
                          key={p.id || pIdx}
                          style={[styles.avatarCircle, { marginLeft: pIdx === 0 ? 0 : -8 }]}
                        >
                          {p.avatarUrl ? (
                            <Image source={{ uri: p.avatarUrl }} style={styles.avatarImg} />
                          ) : (
                            <Text style={styles.avatarInitials}>
                              {p.name ? p.name.charAt(0).toUpperCase() : 'U'}
                            </Text>
                          )}
                        </View>
                      ))}
                      {plan.extraParticipantsCount > 0 && (
                        <View style={[styles.avatarCircle, styles.extraCountBadge, { marginLeft: -8 }]}>
                          <Text style={styles.extraCountText}>+{plan.extraParticipantsCount}</Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {/* Category Tags Row (Bottom) */}
                  <View style={styles.cardTagsRow}>
                    {plan.tags.map((tag, tIdx) => {
                      const isPrimaryTag = tIdx === 0;
                      return (
                        <View
                          key={tIdx}
                          style={[styles.tagPill, isPrimaryTag && styles.tagPillPrimary]}
                        >
                          <Text
                            style={[styles.tagPillText, isPrimaryTag && styles.tagPillTextPrimary]}
                          >
                            {tag}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* ── 4. CATEGORY FILTER MODAL SHEET ───────────────────────────────── */}
        <Modal
          visible={isFilterDropdownVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setIsFilterDropdownVisible(false)}
        >
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setIsFilterDropdownVisible(false)}
          >
            <View style={styles.dropdownSheet}>
              <View style={styles.dropdownSheetHeader}>
                <Text style={styles.dropdownSheetTitle}>Filter Activities</Text>
                <TouchableOpacity onPress={() => setIsFilterDropdownVisible(false)}>
                  <Ionicons name="close" size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {CATEGORY_FILTER_OPTIONS.map((opt) => {
                const isSelected = selectedCategory === opt;
                return (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.dropdownItem, isSelected && styles.dropdownItemActive]}
                    onPress={() => {
                      setSelectedCategory(opt);
                      setIsFilterDropdownVisible(false);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[styles.dropdownItemText, isSelected && styles.dropdownItemTextActive]}
                    >
                      {opt}
                    </Text>
                    {isSelected && <Ionicons name="checkmark" size={18} color="#A6BB58" />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </TouchableOpacity>
        </Modal>
      </View>
    );
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// STYLESHEET (DARK MONOCHROME + NEON LIME ACCENTS)
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },

  // 1. Header Block
  headerBlock: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    color: '#FFFFFF',
    letterSpacing: -0.4,
    marginBottom: 3,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8E92A0',
  },

  // Filter Dropdown Button
  filterDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  filterDropdownText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#FFFFFF',
    maxWidth: 110,
  },

  // 2. Navigation & Date Selector Row
  navAndCalendarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 14,
    gap: 12,
  },
  upcomingBadge: {
    backgroundColor: '#A6BB58',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#050505',
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: '#0C111A',
    borderRadius: 22,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  segBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBtnActive: {
    backgroundColor: '#A6BB58',
  },
  segBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#8E92A0',
  },
  segBtnTextActive: {
    color: '#050505',
    fontFamily: FontFamily.bold,
  },

  // Date Selector Container
  dateSelectorContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  weekArrowBtn: {
    width: 28,
    height: 38,
    borderRadius: 14,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDaysTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  dayItemCol: {
    width: 28,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
  },
  dayItemColActive: {
    backgroundColor: '#A6BB58',
  },
  dayItemWeekday: {
    fontFamily: FontFamily.semiBold,
    fontSize: 9,
    color: '#8E92A0',
    marginBottom: 2,
  },
  dayItemWeekdayActive: {
    color: '#050505',
    fontFamily: FontFamily.bold,
  },
  dayItemNumber: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  dayItemNumberActive: {
    color: '#050505',
  },
  selectedDayDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: '#050505',
    marginTop: 2,
  },
  hasPlansDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: '#A6BB58',
    marginTop: 2,
  },
  placeholderDot: {
    width: 3.5,
    height: 3.5,
    marginTop: 2,
  },

  // 3. Carousel Track & Cards
  carouselTrack: {
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  activityCard: {
    backgroundColor: '#0C111A',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
    marginRight: CARD_SPACING,
  },

  // Image Section (~42% height)
  cardImageContainer: {
    height: 155,
    position: 'relative',
    backgroundColor: '#1A1D27',
  },
  cardHeroImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  timingBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  timingBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  weatherBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  weatherBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },

  // Content Body
  cardBody: {
    padding: 14,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  activityIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  cardActivityName: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    color: '#FFFFFF',
    flex: 1,
  },

  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  metaIcon: {
    marginRight: 6,
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#D1D5DB',
    flex: 1,
  },

  // Participants Row
  participantsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 10,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#101722',
    borderWidth: 2,
    borderColor: '#0C111A',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarInitials: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#A6BB58',
  },
  extraCountBadge: {
    backgroundColor: '#141C28',
  },
  extraCountText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: '#D1D5DB',
  },

  // Category Tags Row
  cardTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  tagPillPrimary: {
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    borderColor: 'rgba(0, 230, 118, 0.25)',
  },
  tagPillText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#9CA3AF',
  },
  tagPillTextPrimary: {
    color: '#00E676',
    fontFamily: FontFamily.semiBold,
  },

  // Empty Carousel Card
  emptyCarouselCard: {
    marginHorizontal: 16,
    backgroundColor: '#0C111A',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#101722',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyCardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyCardSub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8E92A0',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  emptyCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#A6BB58',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
  },
  emptyCreateBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#050505',
  },

  // Filter Dropdown Modal Sheet
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  dropdownSheet: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#0C111A',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    padding: 16,
  },
  dropdownSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  dropdownSheetTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  dropdownItemActive: {
    backgroundColor: 'rgba(166, 187, 88, 0.15)',
  },
  dropdownItemText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: '#D1D5DB',
  },
  dropdownItemTextActive: {
    fontFamily: FontFamily.bold,
    color: '#A6BB58',
  },
});
