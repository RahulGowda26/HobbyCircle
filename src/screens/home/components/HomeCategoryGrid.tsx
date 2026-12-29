// HomeCategoryGrid — Borderless minimal 3D object quick-access categories
// Exactly matching the approved reference design:
// 8 items in 4 columns: Sports, Music, Art & Craft, Photography, Outdoor Activities, Gaming, Communities, Explore Nearby
// Pure black background, zero card boundaries, realistic 3D illustrations, crisp white titles & muted grey subtitles.

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Dimensions } from 'react-native';
import { FontFamily } from '../../../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const CAT_SPORTS = require('../../../assets/images/categories/cat_sports.png');
const CAT_MUSIC = require('../../../assets/images/categories/cat_music.png');
const CAT_ART = require('../../../assets/images/categories/cat_art_craft.png');
const CAT_PHOTO = require('../../../assets/images/categories/cat_photography.png');
const CAT_OUTDOOR = require('../../../assets/images/categories/cat_outdoor.png');
const CAT_GAMING = require('../../../assets/images/categories/cat_gaming.png');
const CAT_COMMUNITIES = require('../../../assets/images/categories/cat_communities.png');
const CAT_MAP = require('../../../assets/images/categories/cat_explore_nearby.png');

interface HomeCategoryGridProps {
  onSelectCategory: (categoryKey: string) => void;
  onFindCommunity: () => void;
  onExploreOnMap: () => void;
}

export const HomeCategoryGrid = React.memo(function HomeCategoryGrid({
  onSelectCategory,
  onFindCommunity,
  onExploreOnMap,
}: HomeCategoryGridProps) {
  const categories = [
    {
      id: 'sports',
      title: 'Sports',
      subtitle: 'Play. Compete.',
      image: CAT_SPORTS,
      onPress: () => onSelectCategory('Sports'),
    },
    {
      id: 'music',
      title: 'Music',
      subtitle: 'Listen. Jam.',
      image: CAT_MUSIC,
      onPress: () => onSelectCategory('Music'),
    },
    {
      id: 'art_craft',
      title: 'Art & Craft',
      subtitle: 'Create. Express.',
      image: CAT_ART,
      onPress: () => onSelectCategory('Arts'),
    },
    {
      id: 'photography',
      title: 'Photography',
      subtitle: 'Capture. Share.',
      image: CAT_PHOTO,
      onPress: () => onSelectCategory('Photography'),
    },
    {
      id: 'outdoor',
      title: 'Outdoor\nActivities',
      subtitle: 'Explore. Be Active.',
      image: CAT_OUTDOOR,
      onPress: () => onSelectCategory('Outdoor'),
    },
    {
      id: 'gaming',
      title: 'Gaming',
      subtitle: 'Play. Connect.',
      image: CAT_GAMING,
      onPress: () => onSelectCategory('Games'),
    },
    {
      id: 'communities',
      title: 'Communities',
      subtitle: 'Join. Belong.',
      image: CAT_COMMUNITIES,
      onPress: onFindCommunity,
    },
    {
      id: 'explore_nearby',
      title: 'Explore Nearby',
      subtitle: 'Find Activities.',
      image: CAT_MAP,
      onPress: onExploreOnMap,
    },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.grid}>
        {categories.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.item}
            onPress={item.onPress}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={`${item.title.replace('\n', ' ')}, ${item.subtitle}`}
          >
            <View style={styles.imageWrapper}>
              <Image source={item.image} style={styles.illustration} resizeMode="contain" />
            </View>
            <Text
              style={styles.title}
              numberOfLines={2}
            >
              {item.title}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 10,
    marginBottom: 20,
    marginTop: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 16,
  },
  item: {
    width: '24%',
    alignItems: 'center',
    paddingVertical: 2,
  },
  imageWrapper: {
    width: '100%',
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 5,
  },
  illustration: {
    width: '100%',
    height: '100%',
    maxWidth: 72,
    maxHeight: 56,
  },
  title: {
    width: '100%',
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.2,
    lineHeight: 14.5,
  },
});
