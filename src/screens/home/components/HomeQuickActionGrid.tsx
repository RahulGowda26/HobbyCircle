// HomeQuickActionGrid — 2x3 shortcut tiles from reference design
// Includes: Create Public Activity, Create Community Activity, Find People, Explore on Map, Find Community, More

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';

interface HomeQuickActionGridProps {
  onCreatePublicActivity: () => void;
  onCreateCommunityActivity: () => void;
  onFindPeople: () => void;
  onExploreOnMap: () => void;
  onFindCommunity: () => void;
  onPressMore: () => void;
}

export const HomeQuickActionGrid = React.memo(function HomeQuickActionGrid({
  onCreatePublicActivity,
  onCreateCommunityActivity,
  onFindPeople,
  onExploreOnMap,
  onFindCommunity,
  onPressMore,
}: HomeQuickActionGridProps) {
  const actions = [
    {
      id: 'public_activity',
      title: 'Create a\nPublic Activity',
      subtitle: 'Bring people together',
      icon: 'calendar' as const,
      iconColor: '#087BFF',
      iconBg: 'rgba(8, 123, 255, 0.18)',
      onPress: onCreatePublicActivity,
    },
    {
      id: 'community_activity',
      title: 'Create a\nCommunity Activity',
      subtitle: 'For your community',
      icon: 'people' as const,
      iconColor: '#F59E0B',
      iconBg: 'rgba(245, 158, 11, 0.18)',
      onPress: onCreateCommunityActivity,
    },
    {
      id: 'find_people',
      title: 'Find People\n ',
      subtitle: 'Meet nearby people',
      icon: 'person' as const,
      iconColor: '#38BDF8',
      iconBg: 'rgba(56, 189, 248, 0.18)',
      onPress: onFindPeople,
    },
    {
      id: 'explore_map',
      title: 'Explore on Map\n ',
      subtitle: 'See nearby activities',
      icon: 'location' as const,
      iconColor: '#F43F5E',
      iconBg: 'rgba(244, 63, 94, 0.18)',
      onPress: onExploreOnMap,
    },
    {
      id: 'find_community',
      title: 'Find Community\n ',
      subtitle: 'Join hobby communities',
      icon: 'people-circle' as const,
      iconColor: '#F5F7FA',
      iconBg: '#101722',
      onPress: onFindCommunity,
    },
    {
      id: 'more',
      title: 'More\n ',
      subtitle: 'Events, guides & more',
      icon: 'grid' as const,
      iconColor: '#E2E8F0',
      iconBg: 'rgba(226, 232, 240, 0.14)',
      onPress: onPressMore,
    },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.grid}>
        {actions.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.card}
            onPress={item.onPress}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={item.title.replace('\n', ' ')}
          >
            <View style={styles.cardTopRow}>
              <View style={[styles.iconBox, { backgroundColor: item.iconBg }]}>
                <Ionicons name={item.icon} size={20} color={item.iconColor} />
              </View>
              <Ionicons
                name="chevron-forward"
                size={14}
                color={HomeTheme.colors.textSecondary}
              />
            </View>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {item.title}
            </Text>
            <Text style={styles.cardSubtitle} numberOfLines={1}>
              {item.subtitle}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[4],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  card: {
    width: '31.8%',
    backgroundColor: HomeTheme.colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: HomeTheme.colors.cardBorder,
    padding: 10,
    justifyContent: 'space-between',
    minHeight: 110,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    lineHeight: 15,
    color: HomeTheme.colors.textPrimary,
    marginBottom: 3,
  },
  cardSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    lineHeight: 13,
    color: HomeTheme.colors.textSecondary,
  },
});
