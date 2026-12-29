// HomeHobbyShortcuts — Horizontal row of compact hobby shortcut cards
// Includes: Realistic photography, hobby name, and real nearby activities count

import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import { FontFamily, FontSize, Spacing } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import { getHobbyImageUrl } from '../../../constants/images';
import type { HobbyRow, ActivityWithDetails } from '../../../types/database';

interface HomeHobbyShortcutsProps {
  hobbies: HobbyRow[];
  activities?: ActivityWithDetails[];
  onSelectHobby: (hobby: HobbyRow) => void;
}

export const HomeHobbyShortcuts = React.memo(function HomeHobbyShortcuts({
  hobbies,
  activities = [],
  onSelectHobby,
}: HomeHobbyShortcutsProps) {
  // Compute counts per hobby from real data only
  const hobbyCards = React.useMemo(() => {
    if (!hobbies || hobbies.length === 0) {
      return [];
    }

    return hobbies.slice(0, 10).map((h) => {
      const count = activities.filter(
        (a) => a.hobby_id === h.id || a.hobby?.name?.toLowerCase() === h.name?.toLowerCase()
      ).length;
      return {
        id: h.id,
        name: h.name,
        rawHobby: h,
        nearbyCount: count,
      };
    });
  }, [hobbies, activities]);

  if (hobbyCards.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {hobbyCards.map((item) => {
          const imgUri = getHobbyImageUrl(item.name);
          return (
            <TouchableOpacity
              key={item.id}
              style={styles.card}
              onPress={() => onSelectHobby(item.rawHobby)}
              activeOpacity={0.82}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, ${item.nearbyCount} nearby activities`}
            >
              <View style={styles.imageContainer}>
                <Image source={{ uri: imgUri }} style={styles.cardImage} />
                <View style={styles.imageOverlay} />
              </View>
              <View style={styles.labelContainer}>
                <Text style={styles.hobbyName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.nearbyText} numberOfLines={1}>
                  {item.nearbyCount} nearby
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing[4],
  },
  scrollContent: {
    paddingHorizontal: Spacing[4],
    gap: 10,
  },
  card: {
    width: 82,
    height: 106,
    borderRadius: 14,
    backgroundColor: HomeTheme.colors.card,
    borderWidth: 1,
    borderColor: HomeTheme.colors.cardBorder,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  imageContainer: {
    width: '100%',
    height: 64,
    position: 'relative',
    backgroundColor: '#0B1D33',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  imageOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(2, 11, 24, 0.15)',
  },
  labelContainer: {
    paddingHorizontal: 6,
    paddingBottom: 6,
    paddingTop: 3,
    alignItems: 'center',
    backgroundColor: HomeTheme.colors.card,
  },
  hobbyName: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: HomeTheme.colors.textPrimary,
    textAlign: 'center',
  },
  nearbyText: {
    fontFamily: FontFamily.regular,
    fontSize: 9.5,
    color: HomeTheme.colors.textSecondary,
    marginTop: 1,
    textAlign: 'center',
  },
});
