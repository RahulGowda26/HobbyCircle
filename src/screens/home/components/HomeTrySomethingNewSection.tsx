// HomeTrySomethingNewSection — Signature "Try Something New" Discovery Surface
// Answers: "I have some free time — what could I actually do?"
// Represents real-world opportunities the user could choose next.
// Sized with canonical imagery, editorial typography, and "Make a Plan →" action.

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, Spacing } from '../../../theme';
import type { ActivityWithDetails, ProfileRow } from '../../../types/database';
import type { HomeHobbyRecommendation, UnplannedConnection } from '../../../types/home';
import { getHobbyImageUrl } from '../../../constants/images';
import { PlanSomethingModal } from '../../../components/modals/PlanSomethingModal';
import { supabase } from '../../../lib/supabase';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = Math.min(265, Math.round(SCREEN_WIDTH * 0.72));

const BRAND_ACCENT = '#FFFFFF';
const STATUS_GREEN = '#10B981';
const CARD_BORDER = '#262626';

export interface HomeTrySomethingNewSectionProps {
  activities?: ActivityWithDetails[];
  nearbyActivities?: ActivityWithDetails[];
  hobbies?: HomeHobbyRecommendation[];
  unplannedConnection?: UnplannedConnection | null;
  currentUserId?: string;
  onSelectHobby?: (hobbyId: string, hobbyName: string) => void;
  onPressActivity?: (activity: ActivityWithDetails) => void;
  onPressMakePlan?: (activity: ActivityWithDetails) => void;
  onPressPlanConnection?: (connection: UnplannedConnection) => void;
  onPressSeeAll?: () => void;
}

function formatFriendlyDateTime(scheduledAtIso: string): string {
  try {
    const target = new Date(scheduledAtIso);
    const now = new Date();
    const isToday =
      target.getDate() === now.getDate() &&
      target.getMonth() === now.getMonth() &&
      target.getFullYear() === now.getFullYear();

    const time = target.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (isToday) return `Today · ${time}`;

    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const isTomorrow =
      target.getDate() === tomorrow.getDate() &&
      target.getMonth() === tomorrow.getMonth() &&
      target.getFullYear() === tomorrow.getFullYear();
    if (isTomorrow) return `Tomorrow · ${time}`;

    const dayName = target.toLocaleDateString([], { weekday: 'short' });
    const dayMonth = target.toLocaleDateString([], { day: 'numeric', month: 'short' });
    return `${dayName}, ${dayMonth} · ${time}`;
  } catch {
    return 'Upcoming';
  }
}

function getSpotsText(act: ActivityWithDetails): string {
  if (!act.max_participants) return 'Spots open';
  const joinedCount = act.participants?.length || 0;
  const spotsLeft = Math.max(0, act.max_participants - joinedCount);
  if (spotsLeft === 1) return '1 spot left';
  return `${spotsLeft} spots left`;
}

function getLocationText(act: ActivityWithDetails): string {
  const loc = act.location_name || 'Nearby Venue';
  if (act.distance_km != null && act.distance_km > 0) {
    return `${loc} · ${act.distance_km.toFixed(1)} km`;
  }
  return loc;
}

export const HomeTrySomethingNewSection = React.memo(
  function HomeTrySomethingNewSection({
    activities = [],
    hobbies = [],
    currentUserId,
    onPressActivity,
    onPressMakePlan,
    onPressSeeAll,
  }: HomeTrySomethingNewSectionProps) {
    const [authUserId, setAuthUserId] = useState<string>('');
    const [planningTargetUser, setPlanningTargetUser] = useState<ProfileRow | null>(null);

    // Fetch auth user ID if not provided as prop
    useEffect(() => {
      if (!currentUserId) {
        supabase.auth.getUser().then(({ data }) => {
          if (data?.user?.id) setAuthUserId(data.user.id);
        });
      }
    }, [currentUserId]);

    const effectiveUserId = currentUserId || authUserId;

    // Filter, validate, and rank eligible discovery activities strictly outside user's hobbies
    const discoveryActivities = useMemo<ActivityWithDetails[]>(() => {
      const seen = new Set<string>();
      const unique: ActivityWithDetails[] = [];

      for (const act of activities) {
        if (act && act.id && !seen.has(act.id)) {
          seen.add(act.id);
          unique.push(act);
        }
      }

      const now = Date.now();
      const userHobbyIdSet = new Set((hobbies || []).map((h) => h.hobby.id));

      // Strict eligibility filtering:
      const eligible = unique.filter((act) => {
        // Exclude activities matching the user's existing hobbies
        if (userHobbyIdSet.has(act.hobby_id)) return false;

        // Exclude activities joined by the current user
        if (act.is_user_joined) return false;

        // Exclude activities created by the current user
        if (effectiveUserId && act.creator_id === effectiveUserId) return false;

        // Exclude if user is in participants list
        if (effectiveUserId && act.participants?.some((p) => p.user_id === effectiveUserId)) {
          return false;
        }

        // Exclude cancelled or non-open activities
        if (act.status === 'cancelled' || act.status === 'completed') return false;

        // Exclude expired activities
        const endTimestamp = new Date(act.end_at || act.scheduled_at).getTime();
        if (endTimestamp <= now) return false;

        // Exclude full activities (no spots left)
        if (act.status === 'full') return false;
        if (act.max_participants) {
          const joinedCount = act.participants?.length || 0;
          if (joinedCount >= act.max_participants) return false;
        }

        return true;
      });

      // Rank by upcoming soonest, then spots, then distance
      eligible.sort((a, b) => {
        const aTime = new Date(a.scheduled_at).getTime();
        const bTime = new Date(b.scheduled_at).getTime();
        if (aTime !== bTime) return aTime - bTime;

        const aSpots = a.max_participants ? a.max_participants - (a.participants?.length || 0) : 999;
        const bSpots = b.max_participants ? b.max_participants - (b.participants?.length || 0) : 999;
        if (aSpots !== bSpots) return bSpots - aSpots;

        const aDist = a.distance_km ?? 999;
        const bDist = b.distance_km ?? 999;
        return aDist - bDist;
      });

      return eligible;
    }, [activities, effectiveUserId, hobbies]);

    const handleMakePlan = useCallback(
      (act: ActivityWithDetails) => {
        if (onPressMakePlan) {
          onPressMakePlan(act);
        } else if (act.creator) {
          setPlanningTargetUser(act.creator);
        } else if (onPressActivity) {
          onPressActivity(act);
        }
      },
      [onPressMakePlan, onPressActivity]
    );

    // Section 11: EMPTY STATE — If no relevant activities exist, RETURN NULL completely
    if (discoveryActivities.length === 0) {
      return null;
    }

    return (
      <View style={styles.container}>
        {/* Section Header */}
        <View style={styles.headerContainer}>
          <Text style={styles.headerTitle}>Try Something New</Text>
          {onPressSeeAll && (
            <TouchableOpacity onPress={onPressSeeAll} activeOpacity={0.7} style={styles.seeAllBtn}>
              <Text style={styles.seeAllText}>See all →</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Discovery Rail */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollList}
          decelerationRate="fast"
          snapToInterval={CARD_WIDTH + 12}
          snapToAlignment="start"
        >
          {discoveryActivities.map((act) => {
            const hobbyName = act.hobby?.name || 'Activity';
            const photoUrl = getHobbyImageUrl(act.hobby?.name, act.title);
            const timeText = formatFriendlyDateTime(act.scheduled_at);
            const locationText = getLocationText(act);
            const spotsText = getSpotsText(act);

            return (
              <TouchableOpacity
                key={act.id}
                style={styles.card}
                activeOpacity={0.92}
                onPress={() => onPressActivity?.(act)}
              >
                {/* 1. Large Activity Image */}
                <View style={styles.imageContainer}>
                  <Image source={{ uri: photoUrl }} style={styles.image} />
                </View>

                {/* Card Content */}
                <View style={styles.cardBody}>
                  {/* 2. Activity / Hobby */}
                  <Text style={styles.hobbyNameText} numberOfLines={1}>
                    {hobbyName.toUpperCase()}
                  </Text>

                  {/* 3. Activity Title */}
                  <Text style={styles.activityTitle} numberOfLines={1}>
                    {act.title}
                  </Text>

                  {/* 4. Date / Time */}
                  <View style={styles.metaRow}>
                    <Ionicons name="calendar-outline" size={13} color="#475569" style={styles.metaIcon} />
                    <Text style={styles.dateTimeText} numberOfLines={1}>
                      {timeText}
                    </Text>
                  </View>

                  {/* 5. Location */}
                  <View style={styles.metaRow}>
                    <Ionicons name="location-outline" size={13} color="#64748B" style={styles.metaIcon} />
                    <Text style={styles.locationText} numberOfLines={1}>
                      {locationText}
                    </Text>
                  </View>

                  {/* Divider line before action */}
                  <View style={styles.cardDivider} />

                  {/* 6. Availability & 7. Action */}
                  <View style={styles.bottomRow}>
                    <View style={styles.spotsBadge}>
                      <Ionicons name="sparkles" size={11} color={STATUS_GREEN} style={{ marginRight: 3 }} />
                      <Text style={styles.spotsText}>{spotsText}</Text>
                    </View>

                    <TouchableOpacity
                      style={styles.makePlanBtn}
                      activeOpacity={0.8}
                      onPress={() => handleMakePlan(act)}
                    >
                      <Text style={styles.makePlanBtnText}>Make a Plan →</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Existing PlanSomethingModal flow */}
        {planningTargetUser && (
          <PlanSomethingModal
            visible={!!planningTargetUser}
            targetUser={{
              id: planningTargetUser.id,
              first_name: planningTargetUser.first_name,
              avatar_url: planningTargetUser.avatar_url,
            }}
            currentUserId={effectiveUserId}
            onClose={() => setPlanningTargetUser(null)}
            onPlanCreated={(newAct) => {
              setPlanningTargetUser(null);
              onPressActivity?.(newAct);
            }}
            onViewActivity={(act) => {
              setPlanningTargetUser(null);
              onPressActivity?.(act);
            }}
          />
        )}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    marginTop: Spacing[2],
    marginBottom: Spacing[6],
    paddingBottom: Spacing[2],
  },
  headerContainer: {
    paddingHorizontal: Spacing[4],
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  seeAllBtn: {
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: BRAND_ACCENT,
  },
  scrollList: {
    paddingHorizontal: Spacing[4],
    gap: 12,
  },
  card: {
    width: CARD_WIDTH,
    backgroundColor: '#12141C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
  },
  imageContainer: {
    width: '100%',
    height: 94,
    backgroundColor: '#12141C',
  },
  image: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  cardBody: {
    paddingHorizontal: 11,
    paddingTop: 8,
    paddingBottom: 10,
  },
  hobbyNameText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#94A3B8',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  activityTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    lineHeight: 19,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  metaIcon: {
    marginRight: 4,
  },
  dateTimeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#94A3B8',
    flex: 1,
  },
  locationText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#94A3B8',
    flex: 1,
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#1E2330',
    marginTop: 6,
    marginBottom: 6,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  spotsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  spotsText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: STATUS_GREEN,
  },
  makePlanBtn: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 10,
  },
  makePlanBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
    color: '#F5F7FA',
  },
});
