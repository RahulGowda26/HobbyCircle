// HomeMadeForYouSection — Redesigned "Made for You" Section
// Section 6: Made for You
// 1. Quick Activities Near You (Happening Now)
// 2. Join Activities (Find Your Crew)
// 3. Try Something New (Step Out of Routine)
// Strictly follows the approved dark smoked-glass visual reference with cinematic imagery and restrained accents.

import React, { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  type ImageSourcePropType,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { FontFamily, Spacing } from '../../../theme';
import type { ActivityWithDetails, HobbyRow } from '../../../types/database';

interface HomeMadeForYouSectionProps {
  userHobbies?: HobbyRow[];
  activities?: ActivityWithDetails[];
  onSelectCategory: (title: string, subtitle?: string, filterKey?: string) => void;
  onPressActivity?: (activity: ActivityWithDetails) => void;
}

interface ChipItem {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  label: string;
  filterKey: string;
  categoryTitle: string;
  categorySubtitle: string;
}

interface FeatureCardConfig {
  key: string;
  badge: {
    icon: keyof typeof Ionicons.glyphMap;
    text: string;
    iconBg: string;
  };
  titlePrefix: string;
  titleAccent: string;
  accentColor: string;
  subtitle: string;
  chips: ChipItem[];
  image: ImageSourcePropType;
  categoryTitle: string;
  categorySubtitle: string;
  filterKey: string;
}

const FEATURE_CARDS: FeatureCardConfig[] = [
  {
    key: 'quick_activities_near_you',
    badge: {
      icon: 'flash',
      text: 'Happening Now',
      iconBg: '#EA580C',
    },
    titlePrefix: 'Quick Activities\n',
    titleAccent: 'Near You',
    accentColor: '#FB923C',
    subtitle: 'Find spontaneous games,\nmeetups and hangouts nearby.',
    chips: [
      {
        icon: 'location-sharp',
        iconColor: '#FB923C',
        label: 'Within 5 km',
        filterKey: 'nearby_5km',
        categoryTitle: 'Nearby Activities',
        categorySubtitle: 'Activities within 5 km of your location',
      },
      {
        icon: 'time-outline',
        iconColor: '#CBD5E1',
        label: 'Today',
        filterKey: 'today',
        categoryTitle: 'Happening Today',
        categorySubtitle: 'Activities and games happening today',
      },
      {
        icon: 'people-outline',
        iconColor: '#CBD5E1',
        label: 'All activities',
        filterKey: 'quick_activities',
        categoryTitle: 'Quick Activities Near You',
        categorySubtitle: 'Spontaneous games, meetups and hangouts nearby',
      },
    ],
    image: {
      uri: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?w=1200&auto=format&fit=crop&q=80',
    },
    categoryTitle: 'Quick Activities Near You',
    categorySubtitle: 'Spontaneous games, meetups and hangouts nearby',
    filterKey: 'quick_activities',
  },
  {
    key: 'join_activities',
    badge: {
      icon: 'people',
      text: 'Find Your Crew',
      iconBg: '#10B981',
    },
    titlePrefix: 'Join Activities',
    titleAccent: '',
    accentColor: '#FFFFFF',
    subtitle: 'Meet people with similar\ninterests and do more together.',
    chips: [
      {
        icon: 'people',
        iconColor: '#10B981',
        label: 'Meet new people',
        filterKey: 'social',
        categoryTitle: 'Meet New People',
        categorySubtitle: 'Social activities and meetups',
      },
      {
        icon: 'calendar-outline',
        iconColor: '#CBD5E1',
        label: 'This week',
        filterKey: 'this_week',
        categoryTitle: 'This Week',
        categorySubtitle: 'Upcoming activities scheduled this week',
      },
      {
        icon: 'people-outline',
        iconColor: '#CBD5E1',
        label: 'Groups & events',
        filterKey: 'groups',
        categoryTitle: 'Groups & Events',
        categorySubtitle: 'Community groups and group events',
      },
    ],
    image: {
      uri: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=1200&auto=format&fit=crop&q=80',
    },
    categoryTitle: 'Join Activities',
    categorySubtitle: 'Meet people with similar interests and do more together',
    filterKey: 'join_activities',
  },
  {
    key: 'try_something_new',
    badge: {
      icon: 'compass',
      text: 'Step Out of Routine',
      iconBg: '#8B5CF6',
    },
    titlePrefix: 'Try Something\n',
    titleAccent: 'New',
    accentColor: '#A78BFA',
    subtitle: 'Discover a new hobby, meet new\npeople, and find your next\nfavourite thing.',
    chips: [
      {
        icon: 'compass-outline',
        iconColor: '#A78BFA',
        label: 'Beginner-friendly',
        filterKey: 'beginner',
        categoryTitle: 'Beginner-Friendly Activities',
        categorySubtitle: 'Great activities to get you started',
      },
      {
        icon: 'location-sharp',
        iconColor: '#A78BFA',
        label: 'Near you',
        filterKey: 'outdoor',
        categoryTitle: 'Near You',
        categorySubtitle: 'Discover fresh activities nearby',
      },
      {
        icon: 'sparkles',
        iconColor: '#A78BFA',
        label: 'Fresh experiences',
        filterKey: 'try_something_new',
        categoryTitle: 'Try Something New',
        categorySubtitle: 'Discover a new hobby and expand your horizon',
      },
    ],
    image: {
      uri: 'https://images.unsplash.com/photo-1551632811-561732d1e306?w=1200&auto=format&fit=crop&q=80',
    },
    categoryTitle: 'Try Something New',
    categorySubtitle: 'Discover a new hobby, meet new people, and find your next favourite thing.',
    filterKey: 'try_something_new',
  },
];

export const HomeMadeForYouSection = React.memo(function HomeMadeForYouSection({
  onSelectCategory,
}: HomeMadeForYouSectionProps) {
  const handlePressCard = useCallback(
    (card: FeatureCardConfig) => {
      onSelectCategory(card.categoryTitle, card.categorySubtitle, card.filterKey);
    },
    [onSelectCategory]
  );

  const handlePressChip = useCallback(
    (chip: ChipItem) => {
      onSelectCategory(chip.categoryTitle, chip.categorySubtitle, chip.filterKey);
    },
    [onSelectCategory]
  );

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.headerBlock}>
        {/* Eyebrow: ✦ CURATED FOR YOU */}
        <View style={styles.eyebrowRow}>
          <Ionicons name="sparkles" size={11} color="#FB923C" />
          <Text style={styles.eyebrowText}>CURATED FOR YOU</Text>
        </View>

        {/* Main Title Row: "Made for You" on left, "Explore All ›" on right */}
        <View style={styles.headerMainRow}>
          <Text style={styles.sectionTitle}>
            Made for <Text style={styles.sectionTitleAccent}>You</Text>
          </Text>

          <TouchableOpacity
            style={styles.exploreAllPill}
            onPress={() =>
              onSelectCategory('Made for You', 'Activities picked around your vibe', 'all')
            }
            activeOpacity={0.75}
          >
            <Text style={styles.exploreAllText}>Explore All</Text>
            <Ionicons name="chevron-forward" size={13} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Subtitle */}
        <Text style={styles.sectionSubtitle}>Activities picked around your vibe</Text>
      </View>

      {/* 3 Vertically Stacked Smoked-Glass Feature Cards */}
      <View style={styles.cardsStack}>
        {FEATURE_CARDS.map((card) => {
          return (
            <TouchableOpacity
              key={card.key}
              style={styles.card}
              onPress={() => handlePressCard(card)}
              activeOpacity={0.92}
            >
              {/* Cinematic Background Image */}
              <Image source={card.image} style={styles.bgImage} />

              {/* Horizontal Dark Gradient Overlay (fades from dark charcoal on left to subtle transparent on right) */}
              <LinearGradient
                colors={[
                  'rgba(10, 13, 19, 0.98)',
                  'rgba(10, 13, 19, 0.88)',
                  'rgba(10, 13, 19, 0.45)',
                  'rgba(10, 13, 19, 0.05)',
                ]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 0.92, y: 0.5 }}
                style={StyleSheet.absoluteFill}
              />

              {/* Bottom Subtle Gradient for Chip Contrast */}
              <LinearGradient
                colors={['transparent', 'rgba(10, 13, 19, 0.65)']}
                start={{ x: 0.5, y: 0.45 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
              />

              {/* Card Content (Left Aligned) */}
              <View style={styles.contentContainer}>
                {/* Top Badge */}
                <View style={styles.badgePill}>
                  <View
                    style={[
                      styles.badgeIconCircle,
                      { backgroundColor: card.badge.iconBg },
                    ]}
                  >
                    <Ionicons name={card.badge.icon} size={11} color="#FFFFFF" />
                  </View>
                  <Text style={styles.badgeText}>{card.badge.text}</Text>
                </View>

                {/* Card Title */}
                <Text style={styles.cardTitle}>
                  {card.titlePrefix}
                  {card.titleAccent.length > 0 && (
                    <Text style={{ color: card.accentColor }}>{card.titleAccent}</Text>
                  )}
                </Text>

                {/* Subtitle */}
                <Text style={styles.cardSubtitle}>{card.subtitle}</Text>

                {/* Chips Row */}
                <View style={styles.chipsRow}>
                  {card.chips.map((chip, idx) => (
                    <TouchableOpacity
                      key={idx}
                      style={styles.chip}
                      onPress={() => handlePressChip(chip)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={chip.icon}
                        size={11.5}
                        color={chip.iconColor || '#CBD5E1'}
                      />
                      <Text style={styles.chipText}>{chip.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Circular Chevron Action Button (Right Aligned) */}
              <View style={styles.chevronButton}>
                <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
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
    marginBottom: Spacing[6],
  },
  headerBlock: {
    paddingHorizontal: Spacing[4],
    marginBottom: 14,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  eyebrowText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#94A3B8',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  headerMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 27,
    color: '#FFFFFF',
    letterSpacing: -0.6,
  },
  sectionTitleAccent: {
    color: '#FB923C',
  },
  exploreAllPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    gap: 3,
  },
  exploreAllText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#8C93A0',
    marginTop: 3,
  },
  cardsStack: {
    paddingHorizontal: Spacing[4],
    gap: 14,
  },
  card: {
    width: '100%',
    minHeight: 184,
    borderRadius: 22,
    backgroundColor: '#0D1017',
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  bgImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  contentContainer: {
    paddingLeft: 16,
    paddingRight: 16,
    paddingTop: 16,
    paddingBottom: 14,
    justifyContent: 'space-between',
  },
  badgePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 20, 28, 0.76)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 18,
    paddingLeft: 4,
    paddingRight: 10,
    paddingVertical: 3.5,
    gap: 6,
    marginBottom: 8,
  },
  badgeIconCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  cardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    color: '#FFFFFF',
    letterSpacing: -0.4,
    lineHeight: 27,
    paddingRight: 52, // Prevent overlap with right circular button
  },
  cardSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#CBD5E1',
    lineHeight: 17,
    marginTop: 5,
    paddingRight: 52, // Prevent overlap with right circular button
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 13,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 20, 28, 0.76)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 14,
    paddingHorizontal: 7.5,
    paddingVertical: 4.5,
    gap: 4,
  },
  chipText: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: '#F1F5F9',
  },
  chevronButton: {
    position: 'absolute',
    right: 14,
    top: 68,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(12, 16, 24, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
