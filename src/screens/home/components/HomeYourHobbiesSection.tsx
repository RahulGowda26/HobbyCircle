// HomeYourHobbiesSection — Horizontally scrollable row of user's personal hobbies
// Section 10: Your Hobbies
// Features: User saved hobbies, realistic photography, nearby activity count, Edit action

import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import { getHobbyImageUrl } from '../../../constants/images';
import type { HobbyRow, ActivityWithDetails } from '../../../types/database';

interface HomeYourHobbiesSectionProps {
  userHobbies: HobbyRow[];
  activities?: ActivityWithDetails[];
  onSelectHobby: (hobby: HobbyRow) => void;
  onPressEdit: () => void;
}

export const HomeYourHobbiesSection = React.memo(function HomeYourHobbiesSection({
  userHobbies,
  activities = [],
  onSelectHobby,
  onPressEdit,
}: HomeYourHobbiesSectionProps) {
  if (!userHobbies || userHobbies.length === 0) {
    return null;
  }

  const displayHobbies = userHobbies;

  return (
    <View style={styles.container}>
      {/* Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Text style={styles.headerIcon}>🎮</Text>
          <Text style={styles.sectionTitle}>Your hobbies</Text>
        </View>
        <TouchableOpacity
          onPress={onPressEdit}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <View style={styles.seeAllRow}>
            <Text style={styles.seeAllText}>Edit</Text>
            <Ionicons name="chevron-forward" size={14} color={HomeTheme.colors.primary} />
          </View>
        </TouchableOpacity>
      </View>

      {/* Cards List */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {displayHobbies.map((hobby) => {
          const imgUri = getHobbyImageUrl(hobby.name);
          const nearby = activities.filter(
            (act) => act.hobby_id === hobby.id || act.hobby?.name?.toLowerCase() === hobby.name?.toLowerCase()
          ).length;

          return (
            <TouchableOpacity
              key={hobby.id}
              style={styles.card}
              onPress={() => onSelectHobby(hobby)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`Your hobby ${hobby.name}`}
            >
              <Image source={{ uri: imgUri }} style={styles.cardImage} />
              <View style={styles.gradientOverlay} />

              <View style={styles.labelWrapper}>
                <Text style={styles.hobbyName} numberOfLines={1}>
                  {hobby.name}
                </Text>
                {nearby > 0 && (
                  <Text style={styles.nearbyText} numberOfLines={1}>
                    {nearby} nearby
                  </Text>
                )}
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing[4],
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerIcon: {
    fontSize: 16,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: HomeTheme.colors.textPrimary,
    letterSpacing: -0.3,
  },
  seeAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: HomeTheme.colors.primary,
  },
  scrollContent: {
    paddingHorizontal: Spacing[4],
    gap: 10,
  },
  card: {
    width: 82,
    height: 104,
    borderRadius: 14,
    backgroundColor: HomeTheme.colors.card,
    borderWidth: 1,
    borderColor: HomeTheme.colors.cardBorder,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  cardImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  gradientOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  labelWrapper: {
    paddingHorizontal: 4,
    paddingBottom: 6,
    alignItems: 'center',
    gap: 1,
  },
  hobbyName: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  nearbyText: {
    fontFamily: FontFamily.regular,
    fontSize: 9,
    color: '#93C5FD',
    textAlign: 'center',
  },
});
