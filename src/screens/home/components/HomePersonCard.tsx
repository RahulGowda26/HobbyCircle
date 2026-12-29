// HomePersonCard — Card for "PEOPLE YOU MIGHT CLICK WITH"
// Matches exact reference UI:
// - 152x254 card with rounded corners & subtle border
// - Full-width photographic avatar header
// - First name + age, location distance, hobby tags
// - Full-width action button (Connect / Pending / Connected)

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Colors, FontFamily, Radii } from '../../../theme';
import type { HomeSuggestedPerson } from '../../../types/home';
import { getCanonicalAvatarUrl } from '../../../utils/avatar';

interface HomePersonCardProps {
  person: HomeSuggestedPerson;
  onPressCard: (person: HomeSuggestedPerson) => void;
  onPressConnect: (person: HomeSuggestedPerson) => void;
  onPressMessage?: (person: HomeSuggestedPerson) => void;
  isConnecting?: boolean;
}

export const HomePersonCard = React.memo(function HomePersonCard({
  person,
  onPressCard,
  onPressConnect,
  onPressMessage,
  isConnecting = false,
}: HomePersonCardProps) {
  const { profile, age, hobbies, distanceKm, connectionStatus } = person;
  const name = profile.first_name || 'Member';
  const displayName = age ? `${name}, ${age}` : name;
  const avatarUrl = getCanonicalAvatarUrl(profile);
  const isConnected = connectionStatus === 'accepted';
  const isPending = connectionStatus === 'pending';

  const hobbyNames = (hobbies ?? []).map((h) => h.hobby?.name).filter(Boolean);
  const displayHobbies = hobbyNames.length > 0 ? hobbyNames : ['General'];

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.9}
      onPress={() => onPressCard(person)}
    >
      {/* Photo Header */}
      <View style={styles.imageHeader}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.personImage} />
        ) : (
          <View style={[styles.personImage, styles.fallbackContainer]}>
            <Text style={styles.fallbackInitial}>{name.charAt(0).toUpperCase()}</Text>
          </View>
        )}
      </View>

      {/* Card Body */}
      <View style={styles.cardContent}>
        <View>
          <Text style={styles.name} numberOfLines={1}>
            {displayName}
          </Text>
          <Text style={styles.distance} numberOfLines={1}>
            {distanceKm ? `${Math.round(distanceKm)} km away` : 'Nearby'}
          </Text>

          <View style={styles.hobbiesRow}>
            {displayHobbies.slice(0, 2).map((h, i) => (
              <View key={i} style={styles.hobbyChip}>
                <Text style={styles.hobbyChipText} numberOfLines={1}>
                  {h}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Action Button */}
        <TouchableOpacity
          style={[
            styles.button,
            isConnected ? styles.buttonConnected : styles.buttonPrimary,
          ]}
          disabled={isConnecting || isPending}
          activeOpacity={0.8}
          onPress={() => {
            if (isConnected && onPressMessage) {
              onPressMessage(person);
            } else {
              onPressConnect(person);
            }
          }}
        >
          <Text
            style={[
              styles.buttonText,
              isConnected ? styles.buttonTextConnected : styles.buttonTextPrimary,
            ]}
          >
            {isConnecting ? '...' : isConnected ? 'Connected' : isPending ? 'Pending' : 'Connect'}
          </Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    width: 152,
    height: 254,
    backgroundColor: '#0C111A',
    borderRadius: Radii.card, // 14px
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  imageHeader: {
    width: '100%',
    height: 100,
    backgroundColor: '#101722',
  },
  personImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  fallbackContainer: {
    backgroundColor: '#101722',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fallbackInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 28,
    color: '#FFFFFF',
  },
  cardContent: {
    flex: 1,
    padding: 10,
    justifyContent: 'space-between',
  },
  name: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    lineHeight: 18,
    color: '#FFFFFF',
    textAlign: 'left',
  },
  distance: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    lineHeight: 15,
    color: '#94A3B8',
    marginTop: 2,
    textAlign: 'left',
  },
  hobbiesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'flex-start',
    gap: 5,
    marginTop: 6,
  },
  hobbyChip: {
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  hobbyChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#94A3B8',
  },
  button: {
    width: '100%',
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  buttonPrimary: {
    backgroundColor: '#FFFFFF',
    borderWidth: 0,
  },
  buttonConnected: {
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  buttonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
  },
  buttonTextPrimary: {
    color: '#050505',
    fontWeight: '700',
  },
  buttonTextConnected: {
    color: '#10B981',
    fontWeight: '600',
  },
});