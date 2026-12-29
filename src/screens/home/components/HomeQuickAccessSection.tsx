// src/screens/home/components/HomeQuickAccessSection.tsx
// FORAY — Quick Access Section (3x2 Compact Horizontal Rectangles)
// Strictly matches FORAY design specifications:
// - 3 columns, 2 rows (6 cards total)
// - Compact horizontal rectangular cards (approx 90–92dp tall, width fills available space)
// - Subtle rounded corners (16dp) and thin border (1dp)
// - Dark Theme: Charcoal cards (#1C1F21), yellowish-olive icons (#C7E64A), white labels (#FFFFFF)
// - Light Theme: White cards (#FFFFFF), subtle pastel icon accents, dark labels (#17191C)
// - Icon positioned cleanly above the title
// - Compact vertical footprint to keep Spotlight prominent

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { FontFamily, useAppTheme } from '../../../theme';

export interface HomeQuickAccessSectionProps {
  onPressActivity?: () => void;
  onPressProgress?: () => void;
  onPressGoals?: () => void;
  onPressPlan?: () => void;
  onPressEvents?: () => void;
  onPressNearby?: () => void;
  onPressUpdates?: () => void;
  onPressCommunities?: () => void;

  // Backward compatibility aliases
  onPressTrackActivity?: () => void;
  onPressViewProgress?: () => void;
  onPressSetGoals?: () => void;
  onPressPlanWithFriends?: () => void;
  onPressCommunityUpdates?: () => void;
  onPressActivitiesNearby?: () => void;
  onPressTrack?: () => void;
  onPressPlans?: () => void;
  onPressPeople?: () => void;
  onPressActivities?: () => void;
  onPressMore?: () => void;
}

interface QuickActionConfig {
  id: string;
  label: string;
  iconFamily: 'ionicons' | 'mci' | 'custom';
  iconName?: string;
  darkIconColor: string;
  lightBg: string;
  lightIconColor: string;
  onPress: () => void;
  accessibilityLabel: string;
}

// Professional 3-bar ascending chart icon matching Lucide: chart-no-axes-column-increasing
// Balanced proportions, clean rounded endpoints, consistent thickness, proper baseline
const AscendingBarChartIcon = React.memo(function AscendingBarChartIcon({
  color,
  size = 25,
}: {
  color: string;
  size?: number;
}) {
  const barWidth = 3.6;
  const barGap = 3.4;
  const barRadius = barWidth / 2;
  const maxHeight = size * 0.84; // 21dp

  return (
    <View
      style={{
        width: size,
        height: size,
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'center',
        paddingBottom: 2,
        gap: barGap,
      }}
    >
      {/* Bar 1: Shortest */}
      <View
        style={{
          width: barWidth,
          height: maxHeight * 0.40,
          backgroundColor: color,
          borderRadius: barRadius,
        }}
      />
      {/* Bar 2: Medium */}
      <View
        style={{
          width: barWidth,
          height: maxHeight * 0.70,
          backgroundColor: color,
          borderRadius: barRadius,
        }}
      />
      {/* Bar 3: Tallest */}
      <View
        style={{
          width: barWidth,
          height: maxHeight,
          backgroundColor: color,
          borderRadius: barRadius,
        }}
      />
    </View>
  );
});

export const HomeQuickAccessSection = React.memo(
  function HomeQuickAccessSection(props: HomeQuickAccessSectionProps) {
    const { width: screenWidth } = useWindowDimensions();
    const { colors, isDark } = useAppTheme();

    // 3 columns with consistent, disciplined Apple spacing
    const horizontalPadding = 16 * 2; // 32
    const totalGaps = 10 * 2; // 20
    const itemWidth = Math.floor((screenWidth - horizontalPadding - totalGaps) / 3);
    // Compact horizontal rectangular card: approx 82-86dp tall
    const itemHeight = Math.max(80, Math.min(88, Math.round(itemWidth * 0.68)));

    const handleActivity =
      props.onPressActivity || props.onPressTrackActivity || props.onPressTrack || (() => {});
    const handleProgress =
      props.onPressProgress || props.onPressViewProgress || props.onPressPlans || (() => {});
    const handleGoals =
      props.onPressGoals || props.onPressSetGoals || props.onPressMore || (() => {});
    const handlePlan =
      props.onPressPlan || props.onPressPlanWithFriends || props.onPressPlans || (() => {});
    const handleEvents =
      props.onPressCommunityUpdates || props.onPressUpdates || props.onPressCommunities || props.onPressEvents || (() => {});
    const handleNearby =
      props.onPressNearby || props.onPressActivitiesNearby || (() => {});

    // Row 1: Track Activity, View Progress, Set Goals (Matched to User Palette Specification)
    const row1: QuickActionConfig[] = [
      {
        id: 'activity',
        label: 'Track Activity',
        iconFamily: 'mci',
        iconName: 'run',
        darkIconColor: '#D3F346', // Vibrant Lime
        lightBg: '#F7FEE7',
        lightIconColor: '#65A30D', // Crisp Lime for light theme
        onPress: handleActivity,
        accessibilityLabel: 'Track Activity',
      },
      {
        id: 'progress',
        label: 'View Progress',
        iconFamily: 'custom',
        darkIconColor: '#C4B6F9', // Soft Lavender / Lilac
        lightBg: '#F5F3FF',
        lightIconColor: '#7C3AED', // Violet for light theme
        onPress: handleProgress,
        accessibilityLabel: 'View Progress',
      },
      {
        id: 'goals',
        label: 'Set Goals',
        iconFamily: 'mci',
        iconName: 'bullseye-arrow',
        darkIconColor: '#FB91A3', // Soft Coral Pink / Rose
        lightBg: '#FFF1F2',
        lightIconColor: '#E11D48', // Rose for light theme
        onPress: handleGoals,
        accessibilityLabel: 'Set Goals',
      },
    ];

    // Row 2: Plan with Friends, Community Updates, Activities Nearby (Matched to User Palette Specification)
    const row2: QuickActionConfig[] = [
      {
        id: 'plan',
        label: 'Plan with Friends',
        iconFamily: 'ionicons',
        iconName: 'calendar-outline',
        darkIconColor: '#F9DE4F', // Warm Sun Yellow
        lightBg: '#FEFCE8',
        lightIconColor: '#D97706', // Amber for light theme
        onPress: handlePlan,
        accessibilityLabel: 'Plan with Friends',
      },
      {
        id: 'events',
        label: 'Community Updates',
        iconFamily: 'ionicons',
        iconName: 'ticket-outline',
        darkIconColor: '#E67EF6', // Vibrant Orchid / Magenta
        lightBg: '#FDF4FF',
        lightIconColor: '#C026D3', // Magenta for light theme
        onPress: handleEvents,
        accessibilityLabel: 'Community Updates',
      },
      {
        id: 'nearby',
        label: 'Activities Nearby',
        iconFamily: 'ionicons',
        iconName: 'location-outline',
        darkIconColor: '#41BEF5', // Sky Blue / Cyan
        lightBg: '#F0F9FF',
        lightIconColor: '#0284C7', // Sky Blue for light theme
        onPress: handleNearby,
        accessibilityLabel: 'Activities Nearby',
      },
    ];

    const renderButton = (item: QuickActionConfig) => {
      // Clean, minimal touchable item blending seamlessly into the dark page
      const iconColor = isDark ? item.darkIconColor : item.lightIconColor;
      const labelColor = isDark ? '#FFFFFF' : '#17191C';

      return (
        <TouchableOpacity
          key={item.id}
          style={[
            styles.card,
            {
              width: itemWidth,
              height: itemHeight,
            },
          ]}
          onPress={item.onPress}
          activeOpacity={0.65}
          accessibilityRole="button"
          accessibilityLabel={item.accessibilityLabel}
        >
          {item.id === 'progress' || item.iconFamily === 'custom' ? (
            <AscendingBarChartIcon color={iconColor} size={25} />
          ) : item.iconFamily === 'mci' ? (
            <MaterialCommunityIcons
              name={item.iconName as any}
              size={26}
              color={iconColor}
            />
          ) : (
            <Ionicons
              name={item.iconName as any}
              size={25}
              color={iconColor}
            />
          )}

          <Text
            style={[styles.label, { color: labelColor }]}
            numberOfLines={2}
            ellipsizeMode="tail"
          >
            {item.label}
          </Text>
        </TouchableOpacity>
      );
    };

    return (
      <View style={styles.container}>
        <View style={styles.row}>{row1.map(renderButton)}</View>
        <View style={styles.row}>{row2.map(renderButton)}</View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    marginVertical: 6,
    paddingHorizontal: 16,
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  card: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  label: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    lineHeight: 16,
    letterSpacing: -0.2,
    marginTop: 7,
    textAlign: 'center',
    paddingHorizontal: 2,
  },
});

