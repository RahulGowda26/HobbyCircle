// HomeHobbyPills — Displays user's actual hobbies with realistic photography and stats

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image } from 'react-native';
import { Colors, FontFamily, FontSize, Spacing, BorderRadius, Shadows } from '../../../theme';
import type { HomeHobbyRecommendation } from '../../../types/home';
import { getHobbyImageUrl } from '../../../constants/images';

interface HomeHobbyPillsProps {
  hobbies: HomeHobbyRecommendation[];
  onSelectHobby: (hobbyId: string) => void;
}

export const HomeHobbyPills = React.memo(function HomeHobbyPills({ hobbies, onSelectHobby }: HomeHobbyPillsProps) {
  if (hobbies.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>BASED ON YOUR HOBBIES</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollList}
      >
        {hobbies.map((item) => {
          const formattedSkill = item.userSkillLevel.replace('_', ' ');
          const photoUrl = getHobbyImageUrl(item.hobby.name);

          return (
            <TouchableOpacity
              key={item.hobby.id}
              style={styles.pillCard}
              onPress={() => onSelectHobby(item.hobby.id)}
              activeOpacity={0.85}
            >
              <Image source={{ uri: photoUrl }} style={styles.hobbyThumb} />
              <View style={styles.infoCol}>
                <Text style={styles.hobbyName}>{item.hobby.name}</Text>
                <Text style={styles.skillText}>Level: {formattedSkill}</Text>

                <View style={styles.statsRow}>
                  <Text style={styles.statText}>
                    {item.activeMembersCount} {item.activeMembersCount === 1 ? 'peer' : 'peers'} nearby
                  </Text>
                  {item.openActivitiesCount > 0 && (
                    <Text style={styles.statTextHighlight}>
                      · {item.openActivitiesCount} active
                    </Text>
                  )}
                </View>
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
    marginBottom: Spacing[6],
  },
  sectionHeader: {
    paddingHorizontal: Spacing[5],
    marginBottom: Spacing[3],
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
    letterSpacing: 1.1,
  },
  scrollList: {
    paddingHorizontal: Spacing[5],
    gap: Spacing[3],
  },
  pillCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.neutral.white,
    borderRadius: 16,
    padding: Spacing[3],
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    minWidth: 200,
    gap: Spacing[3],
    ...Shadows.card,
  },
  hobbyThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    resizeMode: 'cover',
    backgroundColor: Colors.neutral.gray100,
  },
  infoCol: {
    flex: 1,
  },
  hobbyName: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: Colors.neutral.charcoal,
    marginBottom: 2,
  },
  skillText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
    textTransform: 'capitalize',
    marginBottom: 4,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  statText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: Colors.brand.greenDark,
  },
  statTextHighlight: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#D97706',
    marginLeft: 4,
  },
});
