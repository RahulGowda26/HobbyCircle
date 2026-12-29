// HomeYourPlansSection — Section 10: YOUR PLANS
// Shows activities the user is already participating in (joined or host).
// Connects Home with Activities -> People -> Group Chat.
// If user has no active plans, this section is completely hidden as per specification.

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import type { ActivityWithDetails } from '../../../types/database';
import type { HomeNextActivity } from '../../../types/home';
import { getHobbyImageUrl, getAvatarImageUrl } from '../../../constants/images';

interface HomeYourPlansSectionProps {
  upcomingActivities: HomeNextActivity[];
  onPressPlan: (activity: ActivityWithDetails) => void;
  onPressSeeAll: () => void;
}

export const HomeYourPlansSection = React.memo(
  function HomeYourPlansSection({
    upcomingActivities,
    onPressPlan,
    onPressSeeAll,
  }: HomeYourPlansSectionProps) {
    if (!upcomingActivities || upcomingActivities.length === 0) {
      return null;
    }

    return (
      <View style={styles.container}>
        {/* Section Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.sectionTitle}>Your Plans</Text>
            <Text style={styles.sectionSubtitle}>Activities you're part of</Text>
          </View>
          <TouchableOpacity onPress={onPressSeeAll} activeOpacity={0.7}>
            <Text style={styles.seeAllText}>See all →</Text>
          </TouchableOpacity>
        </View>

        {/* Horizontal Plans Scroll */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {upcomingActivities.map((item, index) => {
            const { activity } = item;
            const hobbyName = activity.hobby?.name || 'Football';
            const photoUrl = getHobbyImageUrl(hobbyName);

            const timeString = (() => {
              try {
                const d = new Date(activity.scheduled_at);
                return `${d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} · ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
              } catch {
                return 'Upcoming · 6:00 PM';
              }
            })();

            const joinedParticipants = (activity.participants ?? []).filter(
              (p) => p.status === 'accepted' || p.status === 'joined'
            );
            const joinedCount = Math.max(1, joinedParticipants.length);
            const peopleLabel = `${joinedCount} ${joinedCount === 1 ? 'person' : 'people'}`;

            const planAvatars = joinedParticipants.length > 0
              ? joinedParticipants.slice(0, 3).map((p, idx) =>
                  p.profile?.avatar_url || getAvatarImageUrl(p.profile?.first_name || `PlanUser_${index}_${idx}`)
                )
              : [
                  activity.creator?.avatar_url ||
                    getAvatarImageUrl(activity.creator?.first_name || `Host_${index}`),
                ];

            return (
              <TouchableOpacity
                key={activity.id}
                style={styles.card}
                onPress={() => onPressPlan(activity)}
                activeOpacity={0.88}
              >
                <Image source={{ uri: photoUrl }} style={styles.cardImage} />

                <View style={styles.contentCol}>
                  <Text style={styles.planTitle} numberOfLines={1}>
                    {activity.title}
                  </Text>
                  <Text style={styles.timeText} numberOfLines={1}>
                    {timeString}
                  </Text>
                  <View style={styles.locationRow}>
                    <Ionicons name="location-sharp" size={11.5} color={HomeTheme.colors.primary} />
                    <Text style={styles.locationText} numberOfLines={1}>
                      {activity.location_name || 'Sports Arena'}
                    </Text>
                  </View>

                  {/* Avatars Stack */}
                  <View style={styles.avatarStack}>
                    {planAvatars.map((uri, i) => (
                      <View
                        key={i}
                        style={[
                          styles.avatarStackItem,
                          { marginLeft: i === 0 ? 0 : -6 },
                        ]}
                      >
                        <Image
                          source={{ uri }}
                          style={styles.avatarMini}
                        />
                      </View>
                    ))}
                    <Text style={styles.peopleLabel}>{peopleLabel}</Text>
                  </View>
                </View>

                {/* Open Plan CTA */}
                <TouchableOpacity
                  style={styles.openPlanButton}
                  onPress={() => onPressPlan(activity)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.openPlanText}>Open Plan →</Text>
                </TouchableOpacity>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing[5],
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[3],
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: HomeTheme.colors.textPrimary,
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: HomeTheme.colors.textMuted,
    marginTop: 1,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: HomeTheme.colors.primary,
    marginTop: 2,
  },
  scrollContent: {
    paddingHorizontal: Spacing[4],
    gap: 12,
  },
  card: {
    width: 295,
    backgroundColor: HomeTheme.colors.card,
    borderRadius: 16,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: HomeTheme.colors.cardBorder,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardImage: {
    width: 66,
    height: 66,
    borderRadius: 12,
    backgroundColor: '#1E2330',
  },
  contentCol: {
    flex: 1,
    marginLeft: 10,
    marginRight: 6,
    gap: 2,
  },
  planTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: HomeTheme.colors.textPrimary,
    letterSpacing: -0.2,
  },
  timeText: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: HomeTheme.colors.textSecondary,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  locationText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: HomeTheme.colors.textMuted,
    flex: 1,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  avatarStackItem: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#12141C',
    overflow: 'hidden',
    backgroundColor: '#1E2330',
  },
  avatarMini: {
    width: '100%',
    height: '100%',
  },
  peopleLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: HomeTheme.colors.textSecondary,
    marginLeft: 6,
  },
  openPlanButton: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 11,
    paddingVertical: 6.5,
    borderRadius: BorderRadius.full,
  },
  openPlanText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: '#F5F7FA',
  },
});
