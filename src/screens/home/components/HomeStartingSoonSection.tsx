// HomeStartingSoonSection — Section 6: STARTING SOON (CONDITIONAL)
// Only rendered when there is a genuinely relevant activity starting within the next few hours.
// Gives Home real-time usefulness.

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

interface HomeStartingSoonSectionProps {
  activity: ActivityWithDetails | null;
  startingInText: string; // e.g. "Starts in 45 min" or "Starts in 2 hours"
  onPressActivity: (activity: ActivityWithDetails) => void;
}

export const HomeStartingSoonSection = React.memo(
  function HomeStartingSoonSection({
    activity,
    startingInText,
    onPressActivity,
  }: HomeStartingSoonSectionProps) {
    if (!activity) return null;

    const hobbyName = activity.hobby?.name || 'Activity';
    const photoUrl = getHobbyImageUrl(hobbyName);

    const joinedParticipants = (activity.participants ?? []).filter(
      (p) => p.status === 'accepted' || p.status === 'joined'
    );
    const peopleCount = joinedParticipants.length || 8;
    const peopleLabel = `${peopleCount} people going`;

    return (
      <View style={styles.container}>
        <View style={styles.card}>
          {/* Top header badge */}
          <View style={styles.topRow}>
            <View style={styles.badgeWrapper}>
              <View style={styles.livePulseDot} />
              <Text style={styles.badgeText}>STARTING SOON</Text>
            </View>
            <Text style={styles.startingInText}>{startingInText}</Text>
          </View>

          {/* Activity Info Row */}
          <TouchableOpacity
            style={styles.contentRow}
            onPress={() => onPressActivity(activity)}
            activeOpacity={0.88}
          >
            <Image source={{ uri: photoUrl }} style={styles.activityImage} />

            <View style={styles.infoCol}>
              <Text style={styles.activityTitle} numberOfLines={1}>
                {activity.title}
              </Text>

              <View style={styles.metaRow}>
                <Ionicons name="location-sharp" size={11.5} color={HomeTheme.colors.primary} />
                <Text style={styles.locationText} numberOfLines={1}>
                  {activity.location_name || 'Nearby Arena'}
                </Text>
              </View>

              <View style={styles.metaRow}>
                <Ionicons name="people" size={11.5} color={HomeTheme.colors.textMuted} />
                <Text style={styles.peopleText} numberOfLines={1}>
                  {peopleLabel}
                </Text>
              </View>
            </View>

            {/* Action CTA */}
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => onPressActivity(activity)}
              activeOpacity={0.82}
            >
              <Text style={styles.actionButtonText}>View →</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[4],
  },
  card: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  badgeWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  livePulseDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#F59E0B',
  },
  badgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10.5,
    color: '#FBBF24',
    letterSpacing: 0.8,
  },
  startingInText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: '#FBBF24',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 12,
    padding: 9,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  activityImage: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: '#1E2330',
  },
  infoCol: {
    flex: 1,
    marginLeft: 10,
    marginRight: 6,
    gap: 2,
  },
  activityTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  locationText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#94A3B8',
    flex: 1,
  },
  peopleText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#94A3B8',
  },
  actionButton: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  actionButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#F5F7FA',
  },
});
