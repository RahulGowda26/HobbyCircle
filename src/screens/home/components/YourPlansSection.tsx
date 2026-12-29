// YourPlansSection — Signature HobbyCircle "Play Pass"
// Clean physical ticket-inspired structure for confirmed/upcoming real-world plans.
// "My Plans = things I am actually going to do."

import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, Spacing } from '../../../theme';
import type { HomeNextActivity, UnifiedPlanItem } from '../../../types/home';
import type { ActivityWithDetails, UserTurfBookingItem } from '../../../types/database';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Brand palette constants adhering to HobbyCircle tokens
const BRAND_PURPLE = '#F5F7FA';
const BRAND_PURPLE_LIGHT = '#252A33';
const STATUS_GREEN = '#10B981';
const STATUS_GREEN_LIGHT = 'rgba(16, 185, 129, 0.15)';
const STATUS_AMBER = '#F59E0B';
const STATUS_AMBER_LIGHT = 'rgba(245, 158, 11, 0.15)';
const TICKET_BORDER = 'rgba(255, 255, 255, 0.08)';
const SCREEN_BG = '#050505';

const DEFAULT_AVATARS = [
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100',
];

interface YourPlansSectionProps {
  upcomingActivities: HomeNextActivity[];
  unifiedPlans?: UnifiedPlanItem[];
  onPressActivity: (activity: ActivityWithDetails) => void;
  onPressBooking?: (booking: UserTurfBookingItem) => void;
  onPressSeeAll: () => void;
  onPressCreate?: () => void;
}

function formatFriendlyDate(startIso: string, endIso?: string): string {
  try {
    const target = new Date(startIso);
    const now = new Date();
    const isToday =
      target.getDate() === now.getDate() &&
      target.getMonth() === now.getMonth() &&
      target.getFullYear() === now.getFullYear();

    const time = target.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

    let timeRange = time;
    if (endIso) {
      const endTarget = new Date(endIso);
      const endTime = endTarget.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      timeRange = `${time} – ${endTime}`;
    }

    if (isToday) {
      return `Today · ${timeRange}`;
    }

    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const isTomorrow =
      target.getDate() === tomorrow.getDate() &&
      target.getMonth() === tomorrow.getMonth() &&
      target.getFullYear() === tomorrow.getFullYear();

    if (isTomorrow) {
      return `Tomorrow · ${timeRange}`;
    }

    const dayName = target.toLocaleDateString([], { weekday: 'short' });
    const dayMonth = target.toLocaleDateString([], { day: 'numeric', month: 'short' });
    return `${dayName}, ${dayMonth} · ${timeRange}`;
  } catch {
    return 'Upcoming';
  }
}

function getStartsInCountdown(startIso: string): string | null {
  try {
    const target = new Date(startIso).getTime();
    const now = Date.now();
    const diffMs = target - now;
    if (diffMs <= 0 || diffMs > 24 * 60 * 60 * 1000) {
      return null;
    }
    const totalMinutes = Math.floor(diffMs / (60 * 1000));
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    if (hours > 0) {
      return `Starts in ${hours}h ${mins}m`;
    }
    return `Starts in ${mins}m`;
  } catch {
    return null;
  }
}

export const YourPlansSection = React.memo(function YourPlansSection({
  upcomingActivities,
  unifiedPlans,
  onPressActivity,
  onPressBooking,
  onPressSeeAll,
  onPressCreate,
}: YourPlansSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  // Map plans strictly from existing data
  const displayPlans = useMemo<UnifiedPlanItem[]>(() => {
    if (unifiedPlans && unifiedPlans.length > 0) {
      return unifiedPlans;
    }
    return upcomingActivities.map((item): UnifiedPlanItem => {
      const act = item.activity;
      const hobbyName = act.hobby?.name || act.title;
      return {
        id: act.id,
        type: act.community_id ? ('community_activity' as const) : ('activity' as const),
        title: act.title || hobbyName,
        hobbyName,
        locationName: act.location_name || 'Nearby Venue',
        scheduledAt: act.scheduled_at,
        endAt: act.end_at,
        statusText: item.role === 'host' ? 'Hosting' : 'Confirmed',
        statusVariant: 'success' as const,
        photoUrl: '',
        rawActivity: act,
        role: item.role,
        attachedBooking: null,
        hasBooking: false,
      };
    });
  }, [unifiedPlans, upcomingActivities]);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const scrollX = e.nativeEvent.contentOffset.x;
      const index = Math.round(scrollX / SCREEN_WIDTH);
      if (index !== activeIndex && index >= 0 && index < displayPlans.length) {
        setActiveIndex(index);
      }
    },
    [activeIndex, displayPlans.length]
  );

  // Empty sections stay completely hidden
  if (!displayPlans || displayPlans.length === 0) return null;

  return (
    <View style={styles.container}>
      {/* 2. SECTION HEADER */}
      <View style={styles.headerContainer}>
        <Text style={styles.headerTitle}>My Plans</Text>
      </View>

      {/* 7. PLAY PASS CAROUSEL (One full pass visible at a time) */}
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        decelerationRate="fast"
      >
        {displayPlans.map((plan) => {
          const act = plan.rawActivity;
          const isHost = plan.role === 'host';
          const countdown = getStartsInCountdown(plan.scheduledAt);
          const dateText = formatFriendlyDate(plan.scheduledAt, plan.endAt);

          // Derive Plan State
          const maxParticipants = act?.max_participants ?? null;
          const joinedCount = act?.participants?.length || 1;
          const isWaitingForPeople =
            act &&
            maxParticipants !== null &&
            maxParticipants > joinedCount &&
            act.status === 'open';
          const neededPeople = isWaitingForPeople ? maxParticipants - joinedCount : 0;

          // Status Badge styling
          let statusLabel = 'CONFIRMED';
          let statusBg = STATUS_GREEN_LIGHT;
          let statusColor = STATUS_GREEN;

          if (isWaitingForPeople) {
            statusLabel = 'PLANNING';
            statusBg = STATUS_AMBER_LIGHT;
            statusColor = STATUS_AMBER;
          }

          // Venue / Location info
          const venueDisplay = plan.locationName || 'Nearby Venue';

          // Participant Avatars & Info
          const participants = act?.participants || [];
          const avatarUrls: string[] = [];
          const participantNames: string[] = [];

          for (const p of participants) {
            if (p.profile) {
              if (p.profile.avatar_url) avatarUrls.push(p.profile.avatar_url);
              const name = p.profile.first_name;
              if (name && !participantNames.includes(name)) participantNames.push(name);
            }
          }

          // If no participant avatars from DB, provide clean avatar for visual completeness
          if (avatarUrls.length === 0) {
            avatarUrls.push(DEFAULT_AVATARS[0]);
          }

          const overflowCount = Math.max(0, participants.length - 2);

          // People summary line
          let peopleSummary = '';
          if (isWaitingForPeople) {
            const firstPerson = participantNames[0] || (isHost ? 'You' : 'Host');
            peopleSummary = `${firstPerson} · Waiting for ${neededPeople}`;
          } else if (participantNames.length > 0) {
            peopleSummary = participantNames.slice(0, 2).join(', ');
            if (overflowCount > 0) peopleSummary += ` · +${overflowCount}`;
          } else if (isHost) {
            peopleSummary = 'You · Hosting';
          } else {
            peopleSummary = 'With participants';
          }

          return (
            <View key={plan.id} style={styles.passSlideContainer}>
              <TouchableOpacity
                style={styles.playPassCard}
                activeOpacity={0.92}
                onPress={() => {
                  if (act) {
                    onPressActivity(act);
                  } else if (onPressSeeAll) {
                    onPressSeeAll();
                  }
                }}
              >
                {/* ── TOP SECTION ─────────────────────────────────── */}
                <View style={styles.passTop}>
                  {/* Status Row + Optional Countdown */}
                  <View style={styles.topStatusRow}>
                    <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
                      <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                        {statusLabel}
                      </Text>
                    </View>
                    {countdown ? (
                      <View style={styles.countdownContainer}>
                        <Ionicons name="time-outline" size={12} color="#64748B" />
                        <Text style={styles.countdownText}>{countdown}</Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Activity Title */}
                  <Text style={styles.activityTitle} numberOfLines={1}>
                    {plan.title}
                  </Text>

                  {/* Date & Time */}
                  <View style={styles.metaRow}>
                    <Ionicons name="calendar-outline" size={14} color="#475569" style={styles.metaIcon} />
                    <Text style={styles.dateTimeText}>{dateText}</Text>
                  </View>

                  {/* Venue / Location */}
                  <View style={styles.metaRow}>
                    <Ionicons name="location-outline" size={14} color="#64748B" style={styles.metaIcon} />
                    <Text style={styles.venueText} numberOfLines={1}>
                      {venueDisplay}
                    </Text>
                  </View>

                  {/* People Row */}
                  <View style={styles.peopleRow}>
                    <Text style={styles.withLabel}>WITH</Text>
                    <View style={styles.avatarStack}>
                      {avatarUrls.slice(0, 3).map((uri, idx) => (
                        <Image
                          key={idx}
                          source={{ uri }}
                          style={[
                            styles.avatar,
                            idx > 0 && { marginLeft: -6 },
                          ]}
                        />
                      ))}
                    </View>
                    <Text style={styles.peopleSummaryText} numberOfLines={1}>
                      {peopleSummary}
                    </Text>
                  </View>
                </View>

                {/* ── TICKET PERFORATION & NOTCHES ─────────────── */}
                <View style={styles.perforationRow}>
                  {/* Semicircle left cutout */}
                  <View style={styles.notchLeft} />

                  {/* Perforated dashed divider */}
                  <View style={styles.dashedLineContainer}>
                    <View style={styles.dashedLine} />
                  </View>

                  {/* Semicircle right cutout */}
                  <View style={styles.notchRight} />
                </View>

                {/* ── BOTTOM STUB / ACTION BAR ────────────────────── */}
                <View style={styles.passBottom}>
                  <View style={styles.bottomInfoCol}>
                    {isWaitingForPeople ? (
                      <View style={styles.bookingStatusRow}>
                        <Ionicons name="people-outline" size={14} color="#D97706" />
                        <Text style={styles.waitingPeopleText}>
                          Waiting for {neededPeople} {neededPeople === 1 ? 'person' : 'people'}
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.bookingStatusRow}>
                        <Ionicons name="checkmark-circle" size={14} color={STATUS_GREEN} />
                        <Text style={styles.courtBookedText}>
                          {isHost ? 'Hosting · Confirmed' : "You're going · Confirmed"}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.actionBtnRow}>
                    <Text style={styles.actionBtnText}>View Plan</Text>
                    <Ionicons name="arrow-forward" size={13} color={BRAND_PURPLE} style={{ marginLeft: 3 }} />
                  </View>
                </View>
              </TouchableOpacity>
            </View>
          );
        })}
      </ScrollView>

      {/* Pagination Dots (Only if multiple plans) */}
      {displayPlans.length > 1 && (
        <View style={styles.dotsRow}>
          {displayPlans.map((_, idx) => {
            const isActive = idx === activeIndex;
            return (
              <View
                key={idx}
                style={[
                  styles.dot,
                  isActive ? styles.activeDot : styles.inactiveDot,
                ]}
              />
            );
          })}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginTop: Spacing[1],
    marginBottom: Spacing[3],
  },
  headerContainer: {
    paddingHorizontal: Spacing[4],
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 21,
    color: '#111827',
    letterSpacing: -0.3,
  },
  headerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerHostBtn: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerHostBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: BRAND_PURPLE,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: BRAND_PURPLE,
  },

  // Carousel slide container ensures 1 full pass per page with intentional margins
  passSlideContainer: {
    width: SCREEN_WIDTH,
    paddingHorizontal: Spacing[4],
  },

  // 1. Signature Play Pass Card Surface
  playPassCard: {
    backgroundColor: '#0C111A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TICKET_BORDER,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2,
  },

  // Top Section
  passTop: {
    paddingTop: 12,
    paddingBottom: 10,
    paddingHorizontal: 14,
  },
  topStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 5,
  },
  statusBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  countdownContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
  },
  countdownText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#94A3B8',
  },
  activityTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16.5,
    lineHeight: 22,
    color: '#FFFFFF',
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  metaIcon: {
    marginRight: 6,
  },
  dateTimeText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  venueText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#94A3B8',
    flex: 1,
  },
  peopleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#1E2330',
  },
  withLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 9.5,
    color: '#64748B',
    letterSpacing: 0.5,
    marginRight: 6,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 6,
  },
  avatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#12141C',
    backgroundColor: '#1E2330',
  },
  peopleSummaryText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
    flex: 1,
  },

  // 4. Ticket Perforation & Semicircle Notches
  perforationRow: {
    height: 14,
    position: 'relative',
    justifyContent: 'center',
    backgroundColor: '#12141C',
  },
  notchLeft: {
    position: 'absolute',
    left: -8,
    top: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: SCREEN_BG,
    borderWidth: 1,
    borderColor: TICKET_BORDER,
    zIndex: 2,
  },
  notchRight: {
    position: 'absolute',
    right: -8,
    top: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: SCREEN_BG,
    borderWidth: 1,
    borderColor: TICKET_BORDER,
    zIndex: 2,
  },
  dashedLineContainer: {
    flex: 1,
    marginHorizontal: 14,
    height: 1,
    justifyContent: 'center',
  },
  dashedLine: {
    height: 0,
    borderTopWidth: 1,
    borderTopColor: '#1E2330',
    borderStyle: 'dashed',
  },

  // Bottom Stub / Action Bar
  passBottom: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#1A1B1E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottomInfoCol: {
    flex: 1,
  },
  bookingStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  courtBookedText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: STATUS_GREEN,
  },
  waitingPeopleText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: STATUS_AMBER,
  },
  actionBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: BRAND_PURPLE_LIGHT,
    borderWidth: 1,
    borderColor: '#303A49',
  },
  actionBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: BRAND_PURPLE,
  },

  // Carousel Pagination Dots
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    gap: 5,
  },
  dot: {
    height: 5,
    borderRadius: 2.5,
  },
  activeDot: {
    width: 12,
    backgroundColor: BRAND_PURPLE,
  },
  inactiveDot: {
    width: 5,
    backgroundColor: '#1E2330',
  },
});

