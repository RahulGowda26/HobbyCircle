// src/screens/tracker/components/TrackerActivityCard.tsx
// Screen 1: Photographic Activity Card with title, weekly count, and category icon badge

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize } from '../../../theme';
import type { UserActivity } from '../../../types/activity-tracker';

const CARD_WIDTH = 136;
const CARD_HEIGHT = 170;

interface TrackerActivityCardProps {
  activity: UserActivity;
  onPress: () => void;
}

export const TrackerActivityCard = React.memo(function TrackerActivityCard({
  activity,
  onPress,
}: TrackerActivityCardProps) {
  const fallbackImage =
    'https://images.unsplash.com/photo-1517649763962-0c623266ddc0?auto=format&fit=crop&w=600&q=80';

  return (
    <TouchableOpacity
      style={styles.container}
      activeOpacity={0.88}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${activity.name}`}
    >
      {/* Background Cover Image */}
      <Image
        source={{ uri: activity.coverImage || fallbackImage }}
        style={styles.coverImage}
        resizeMode="cover"
      />

      {/* Dark Gradient Overlay */}
      <View style={styles.gradientOverlay} />

      {/* Top Left Icon Pill */}
      <View style={styles.iconPill}>
        <Ionicons name={(activity.icon as any) || 'fitness-outline'} size={15} color="#A6BB58" />
        <Ionicons name={(activity.icon as any) || 'fitness-outline'} size={15} color="#A6BB58" />
      </View>

      {/* Bottom Content */}
      <View style={styles.bottomContent}>
        <Text style={styles.title} numberOfLines={1}>
          {activity.name}
        </Text>
        <Text style={styles.subtitle}>
          {activity.sessionCountThisWeek ?? 0} this week
        </Text>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#0C111A',
    marginRight: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  gradientOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5, 7, 10, 0.42)',
  },
  iconPill: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(204, 255, 0, 0.3)',
  },
  bottomContent: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  subtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
  },
});
