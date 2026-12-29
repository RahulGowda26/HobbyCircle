// src/screens/home/components/HomeAsymmetricQuickAccess.tsx
// HobbyCircle Home — Pixel-Faithful Master 3D Quick-Access Hub
//
// 100% Exact 1:1 Match to the Locked Art-Directed Reference Layout:
// - Standalone 3D artwork with authentic volumetric lighting, halos, and native black background blending
// - All 5 distinct actions with interactive touch hitboxes and haptic opacity feedback:
//   1. Track an Activity (Hero 3D Map, Compass, Route & Cyan Button)
//   2. Log an Activity (3D Notebook, Pen, Foliage & Amber Button)
//   3. View Progress (3D Bar Chart, Arrow & Teal Button)
//   4. Set Goals (3D Target, Golden Arrow & Amber Button)
//   5. Plan with Friends (3D Calendar, Friend Avatars & Violet Button)

import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Image,
  useWindowDimensions,
} from 'react-native';

const IMG_MASTER_3D = require('../../../assets/images/quick_actions/quick_access_master.png');

export interface HomeAsymmetricQuickAccessProps {
  onTrackActivity: () => void;
  onLogActivity: () => void;
  onViewProgress: () => void;
  onSetGoals: () => void;
  onPlanWithFriends: () => void;
}

export const HomeAsymmetricQuickAccess = React.memo(
  function HomeAsymmetricQuickAccess({
    onTrackActivity,
    onLogActivity,
    onViewProgress,
    onSetGoals,
    onPlanWithFriends,
  }: HomeAsymmetricQuickAccessProps) {
    const { width } = useWindowDimensions();

    // 1024 x 682 aspect ratio (1.5015 : 1)
    const containerHeight = Math.round(width * (682 / 1024));

    return (
      <View
        style={[styles.container, { width, height: containerHeight }]}
        accessibilityRole="none"
        accessibilityLabel="Quick access actions"
      >
        {/* Full-width Master 3D Quick Access Artwork */}
        <Image
          source={IMG_MASTER_3D}
          style={[styles.masterImage, { width, height: containerHeight }]}
          resizeMode="contain"
        />

        {/* 1. Track an Activity Hitbox (Left) */}
        <TouchableOpacity
          style={[
            styles.touchZone,
            {
              left: 0,
              top: '4%',
              width: '46%',
              height: '80%',
            },
          ]}
          onPress={onTrackActivity}
          activeOpacity={0.72}
          accessibilityRole="button"
          accessibilityLabel="Track an Activity"
          accessibilityHint="Opens live GPS tracking and workout timer"
        />

        {/* 2. Log an Activity Hitbox (Upper-Middle) */}
        <TouchableOpacity
          style={[
            styles.touchZone,
            {
              left: '46%',
              top: '4%',
              width: '26%',
              height: '48%',
            },
          ]}
          onPress={onLogActivity}
          activeOpacity={0.72}
          accessibilityRole="button"
          accessibilityLabel="Log an Activity"
          accessibilityHint="Opens manual entry to log a completed activity"
        />

        {/* 3. View Progress Hitbox (Upper-Right) */}
        <TouchableOpacity
          style={[
            styles.touchZone,
            {
              left: '72%',
              top: '4%',
              width: '28%',
              height: '48%',
            },
          ]}
          onPress={onViewProgress}
          activeOpacity={0.72}
          accessibilityRole="button"
          accessibilityLabel="View Progress"
          accessibilityHint="Opens activity analytics and personal progress"
        />

        {/* 4. Set Goals Hitbox (Lower-Middle) */}
        <TouchableOpacity
          style={[
            styles.touchZone,
            {
              left: '36%',
              top: '52%',
              width: '28%',
              height: '46%',
            },
          ]}
          onPress={onSetGoals}
          activeOpacity={0.72}
          accessibilityRole="button"
          accessibilityLabel="Set Goals"
          accessibilityHint="Opens tasks and challenges to set hobby goals"
        />

        {/* 5. Plan with Friends Hitbox (Lower-Right) */}
        <TouchableOpacity
          style={[
            styles.touchZone,
            {
              left: '64%',
              top: '52%',
              width: '36%',
              height: '46%',
            },
          ]}
          onPress={onPlanWithFriends}
          activeOpacity={0.72}
          accessibilityRole="button"
          accessibilityLabel="Plan with Friends"
          accessibilityHint="Opens flow to schedule and invite friends"
        />
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#050505',
    position: 'relative',
    overflow: 'hidden',
    marginVertical: 4,
  },
  masterImage: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  touchZone: {
    position: 'absolute',
    zIndex: 2,
    backgroundColor: 'transparent',
  },
});
