// HomePeopleSection — Section 8: PEOPLE YOU COULD PLAY WITH
// Tighter member cards filtering out test/placeholder accounts.
// Structure: Photo -> Name -> Location -> Shared hobbies -> [ View ]

import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import type { HomeSuggestedPerson } from '../../../types/home';
import { getAvatarImageUrl } from '../../../constants/images';

interface HomePeopleSectionProps {
  people: HomeSuggestedPerson[];
  onPressCard: (person: HomeSuggestedPerson) => void;
  onPressSeeAll: () => void;
}

export const HomePeopleSection = React.memo(function HomePeopleSection({
  people,
  onPressCard,
  onPressSeeAll,
}: HomePeopleSectionProps) {
  // Filter out obvious test/placeholder accounts and prioritize real profiles with photos
  const validPeople = useMemo(() => {
    const testKeywords = ['customer', 'test', 'demo', 'admin', 'placeholder', 'sample', 'dummy', 'fake'];

    return people
      .filter((p) => {
        const firstName = (p.profile?.first_name || '').trim().toLowerCase();

        if (!firstName || testKeywords.includes(firstName)) return false;
        if (testKeywords.some((kw) => firstName.includes(kw))) return false;
        return true;
      })
      .sort((a, b) => {
        // Prioritize real profile photo when available
        const aHasPhoto = a.profile?.avatar_url ? 1 : 0;
        const bHasPhoto = b.profile?.avatar_url ? 1 : 0;
        if (aHasPhoto !== bHasPhoto) return bHasPhoto - aHasPhoto;

        // Then prioritize profiles with shared hobbies
        const aHobbies = a.hobbies?.length || 0;
        const bHobbies = b.hobbies?.length || 0;
        return bHobbies - aHobbies;
      });
  }, [people]);

  if (validPeople.length === 0) return null;

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.sectionTitle}>People You Could Play With</Text>
          <Text style={styles.sectionSubtitle}>People nearby with similar hobbies</Text>
        </View>
        <TouchableOpacity onPress={onPressSeeAll} activeOpacity={0.7}>
          <Text style={styles.seeAllText}>See all →</Text>
        </TouchableOpacity>
      </View>

      {/* Horizontal People Rail */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {validPeople.map((person) => {
          const { profile, hobbies, city } = person;
          const firstName = profile.first_name || 'Member';
          const avatarUrl = profile.avatar_url || getAvatarImageUrl(firstName);
          const locationName = city || 'Bengaluru';

          const hobbyNames = (hobbies ?? [])
            .slice(0, 2)
            .map((h) => h.hobby?.name)
            .filter(Boolean);

          const hobbiesText =
            hobbyNames.length > 0
              ? hobbyNames.join(' · ')
              : person.sharedHobbyName || 'Sports & Fitness';

          return (
            <TouchableOpacity
              key={profile.id}
              style={styles.card}
              onPress={() => onPressCard(person)}
              activeOpacity={0.88}
            >
              {/* PHOTO */}
              <View style={styles.avatarContainer}>
                <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
              </View>

              {/* Name */}
              <Text style={styles.nameText} numberOfLines={1}>
                {firstName}
              </Text>

              {/* Location */}
              <View style={styles.locationRow}>
                <Ionicons name="location-sharp" size={10.5} color={HomeTheme.colors.primary} />
                <Text style={styles.locationText} numberOfLines={1}>
                  {locationName}
                </Text>
              </View>

              {/* Shared Hobbies */}
              <Text style={styles.hobbiesText} numberOfLines={1}>
                {hobbiesText}
              </Text>

              {/* [ View ] Action */}
              <TouchableOpacity
                style={styles.viewButton}
                onPress={() => onPressCard(person)}
                activeOpacity={0.8}
              >
                <Text style={styles.viewButtonText}>View</Text>
              </TouchableOpacity>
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
    alignItems: 'flex-start',
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[2.5],
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: HomeTheme.colors.textPrimary,
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: HomeTheme.colors.textMuted,
    marginTop: 1,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: HomeTheme.colors.primary,
    marginTop: 2,
  },
  scrollContent: {
    paddingHorizontal: Spacing[4],
    gap: 10,
  },
  card: {
    width: 132,
    backgroundColor: HomeTheme.colors.card,
    borderRadius: 16,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: HomeTheme.colors.cardBorder,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  avatarContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginBottom: 6,
    overflow: 'hidden',
    backgroundColor: '#1E2330',
  },
  avatarImage: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  nameText: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: HomeTheme.colors.textPrimary,
    textAlign: 'center',
    marginBottom: 2,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginBottom: 3,
  },
  locationText: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: HomeTheme.colors.textMuted,
  },
  hobbiesText: {
    fontFamily: FontFamily.regular,
    fontSize: 10.5,
    color: HomeTheme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: 8,
  },
  viewButton: {
    width: '100%',
    backgroundColor: '#EDF7EE',
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: HomeTheme.colors.primary,
  },
});
