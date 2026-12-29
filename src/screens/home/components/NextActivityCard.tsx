// NextActivityCard — Clean light theme cards for all upcoming activities (supports multiple joined/created)

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, BorderRadius, Shadows } from '../../../theme';
import type { HomeNextActivity } from '../../../types/home';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

interface NextActivityCardProps {
  upcomingActivities?: HomeNextActivity[];
  nextActivity?: HomeNextActivity | null; // For backward compatibility
  onPressActivity: (activity: ActivityWithDetails) => void;
  onPressExplore: () => void;
  onPressCreate?: () => void;
}

// Format ISO date string into friendly readable string (e.g. "Sat, Sep 5 · 1:05 AM")
function formatScheduledDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    const day = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return `${day} · ${time}`;
  } catch {
    return 'Upcoming';
  }
}

export const NextActivityCard = React.memo(function NextActivityCard({
  upcomingActivities,
  nextActivity,
  onPressActivity,
  onPressExplore,
  onPressCreate,
}: NextActivityCardProps) {
  // Use upcomingActivities array if provided, otherwise fallback to single nextActivity
  const items: HomeNextActivity[] =
    upcomingActivities && upcomingActivities.length > 0
      ? upcomingActivities
      : nextActivity
      ? [nextActivity]
      : [];

  if (items.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>YOUR UPCOMING ACTIVITIES</Text>
        </View>

        <View style={styles.emptyCard}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="calendar-outline" size={24} color={Colors.brand.green} />
          </View>
          <Text style={styles.emptyTitle}>Nothing planned yet</Text>
          <Text style={styles.emptySubtitle}>
            Join an upcoming match or create an activity to find people to play with.
          </Text>

          <View style={styles.emptyActionsRow}>
            <TouchableOpacity
              style={styles.exploreButton}
              onPress={onPressExplore}
              activeOpacity={0.85}
            >
              <Text style={styles.exploreButtonText}>Explore activities →</Text>
            </TouchableOpacity>

            {onPressCreate && (
              <TouchableOpacity
                style={styles.createButton}
                onPress={onPressCreate}
                activeOpacity={0.85}
              >
                <Ionicons name="add" size={16} color={Colors.brand.green} style={{ marginRight: 4 }} />
                <Text style={styles.createButtonText}>Create</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>YOUR UPCOMING ACTIVITIES</Text>
        {items.length > 1 && (
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{items.length} sessions</Text>
          </View>
        )}
      </View>

      <View style={styles.cardsList}>
        {items.map((item, index) => {
          const { activity, role, spotsRemaining } = item;
          const participantCount = (activity.participants ?? []).filter(
            (p) => p.status === 'joined'
          ).length;
          const dateFormatted = formatScheduledDate(activity.scheduled_at);
          const hobbyName = activity.hobby?.name || 'Tennis';
          const photoUrl = getHobbyImageUrl(hobbyName);

          return (
            <TouchableOpacity
              key={activity.id || index}
              style={styles.activeCard}
              onPress={() => onPressActivity(activity)}
              activeOpacity={0.88}
            >
              {/* Realistic Activity Banner Photograph */}
              <View style={styles.bannerContainer}>
                <Image source={{ uri: photoUrl }} style={styles.bannerImage} />
                <View style={styles.hobbyBadge}>
                  <Text style={styles.hobbyBadgeText}>{hobbyName}</Text>
                </View>
                {role === 'host' && (
                  <View style={styles.hostBadge}>
                    <Text style={styles.hostBadgeText}>HOSTING</Text>
                  </View>
                )}
              </View>

              <View style={styles.cardBody}>
                <View style={styles.titleRow}>
                  <Text style={styles.activityTitle} numberOfLines={2}>
                    {activity.title}
                  </Text>
                  <Text style={styles.dateText}>{dateFormatted}</Text>
                </View>

                <View style={styles.detailsRow}>
                  <View style={styles.detailItem}>
                    <Ionicons name="location" size={15} color={Colors.brand.green} />
                    <Text style={styles.detailText} numberOfLines={1}>
                      {activity.location_name}
                    </Text>
                  </View>

                  <View style={styles.detailItem}>
                    <Ionicons name="people" size={15} color={Colors.neutral.gray500} />
                    <Text style={styles.detailText}>
                      {participantCount} going
                      {spotsRemaining > 0 ? ` · ${spotsRemaining} spots left` : ''}
                    </Text>
                  </View>
                </View>

                <View style={styles.actionRow}>
                  <Text style={styles.viewLinkText}>View session details →</Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[5],
    marginBottom: Spacing[6],
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing[3],
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
    letterSpacing: 1.1,
  },
  countBadge: {
    backgroundColor: Colors.brand.greenLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  countBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: Colors.brand.greenDark,
    letterSpacing: 0.5,
  },
  cardsList: {
    gap: Spacing[4],
  },
  hostBadge: {
    position: 'absolute',
    top: Spacing[3],
    right: Spacing[3],
    backgroundColor: Colors.brand.greenLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.brand.green,
  },
  hostBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: Colors.brand.greenDark,
    letterSpacing: 0.5,
  },
  activeCard: {
    backgroundColor: Colors.neutral.white,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    ...Shadows.md,
  },
  bannerContainer: {
    height: 120,
    width: '100%',
    position: 'relative',
    backgroundColor: Colors.neutral.gray100,
  },
  bannerImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  hobbyBadge: {
    position: 'absolute',
    top: Spacing[3],
    left: Spacing[3],
    backgroundColor: Colors.neutral.white,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    ...Shadows.sm,
  },
  hobbyBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xs,
    color: Colors.brand.greenDark,
  },
  cardBody: {
    padding: Spacing[4],
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing[2],
  },
  activityTitle: {
    flex: 1,
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    color: Colors.neutral.charcoal,
    marginRight: Spacing[2],
  },
  dateText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
  },
  detailsRow: {
    gap: Spacing[1.5],
    marginBottom: Spacing[3],
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray600,
    flex: 1,
  },
  actionRow: {
    borderTopWidth: 1,
    borderTopColor: Colors.neutral.gray100,
    paddingTop: Spacing[2.5],
    alignItems: 'flex-end',
  },
  viewLinkText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: Colors.brand.green,
  },
  emptyCard: {
    backgroundColor: Colors.neutral.white,
    borderRadius: 20,
    padding: Spacing[5],
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    ...Shadows.sm,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.brand.greenLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing[3],
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    color: Colors.neutral.charcoal,
    marginBottom: Spacing[1],
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray500,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Spacing[4],
  },
  emptyActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[3],
  },
  exploreButton: {
    backgroundColor: Colors.brand.green,
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[2.5],
    borderRadius: BorderRadius.full,
  },
  exploreButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: Colors.neutral.white,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.brand.green,
    paddingHorizontal: Spacing[3.5],
    paddingVertical: Spacing[2.5],
    borderRadius: BorderRadius.full,
  },
  createButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: Colors.brand.green,
  },
});
