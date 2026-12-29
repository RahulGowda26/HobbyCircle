// src/screens/people/components/PeoplePortraitCard.tsx
// FORAY — Portrait-Led Monochromatic People Card matching Screenshot Reference
// Personal, photographic, relationship-focused.
// Natural-colour full-bleed portrait photo with bottom readability scrim gradient,
// Person's name, up to 2 hobby capsule badges with emojis,
// and circular connect button [👤+] supporting real friendship states:
// Add Friend | Request Sent | Respond to Request | Friends | Unavailable.
// Strictly NO exact location distance exposed.

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import { useGlassTokens } from '../../../components/ui';
import type { UserMatchProfile } from '../../../types/explore';
import { getCanonicalAvatarUrl, getInitials } from '../../../utils/avatar';

interface PeoplePortraitCardProps {
  match: UserMatchProfile;
  onPress: () => void;
  onConnect: () => void;
  isConnecting?: boolean;
  cardWidth?: number;
  cardHeight?: number;
}

export function getHobbyEmoji(name?: string): string {
  if (!name) return '🎯';
  const txt = name.toLowerCase();
  if (txt.includes('basket')) return '🏀';
  if (txt.includes('game') || txt.includes('gaming')) return '🎮';
  if (txt.includes('photo') || txt.includes('camera')) return '📷';
  if (txt.includes('travel') || txt.includes('trip')) return '✈️';
  if (txt.includes('foot') || txt.includes('soccer')) return '⚽';
  if (txt.includes('music') || txt.includes('sing') || txt.includes('guitar')) return '🎵';
  if (txt.includes('fit') || txt.includes('gym') || txt.includes('workout')) return '🏋️';
  if (txt.includes('run') || txt.includes('jog') || txt.includes('marathon')) return '🏃';
  if (txt.includes('cycl') || txt.includes('bike')) return '🚴';
  if (txt.includes('badminton')) return '🏸';
  if (txt.includes('tennis')) return '🎾';
  if (txt.includes('cricket')) return '🏏';
  if (txt.includes('hike') || txt.includes('trek')) return '🥾';
  if (txt.includes('cook') || txt.includes('food')) return '🍳';
  if (txt.includes('read') || txt.includes('book')) return '📚';
  if (txt.includes('art') || txt.includes('paint')) return '🎨';
  if (txt.includes('swim')) return '🏊';
  if (txt.includes('dance')) return '💃';
  if (txt.includes('yoga')) return '🧘';
  if (txt.includes('code') || txt.includes('tech')) return '💻';
  return '✨';
}

export const PeoplePortraitCard = React.memo(function PeoplePortraitCard({
  match,
  onPress,
  onConnect,
  isConnecting = false,
  cardWidth = 172,
  cardHeight,
}: PeoplePortraitCardProps) {
  const glass = useGlassTokens();
  const [imgFailed, setImgFailed] = useState(false);

  const { profile, hobbies = [], connectionStatus, isConnectionRequester } = match;

  const isUnavailable = profile.open_to_new_people === false;
  const isFriends = connectionStatus === 'accepted';
  const isRequested = connectionStatus === 'pending' && isConnectionRequester === true;
  const isPendingForMe = connectionStatus === 'pending' && isConnectionRequester === false;

  const canonicalAvatar = getCanonicalAvatarUrl(profile);
  const avatarUrl = !imgFailed ? canonicalAvatar : null;

  const fullName =
    (profile as any).full_name ||
    `${profile.first_name || 'Member'} ${(profile as any).last_name || ''}`.trim();

  const hobbyNames = hobbies.map((h) => h.hobby?.name || (h as any).name || 'Interest');
  const visibleHobbies = hobbyNames.slice(0, 2);

  let actionLabel = 'Add Friend';
  let actionIcon: keyof typeof Ionicons.glyphMap = 'person-add-outline';
  if (isUnavailable) {
    actionLabel = 'Unavailable';
    actionIcon = 'lock-closed-outline';
  } else if (isFriends) {
    actionLabel = 'Friends';
    actionIcon = 'checkmark';
  } else if (isRequested) {
    actionLabel = 'Request Sent';
    actionIcon = 'time-outline';
  } else if (isPendingForMe) {
    actionLabel = 'Respond to Request';
    actionIcon = 'person-outline';
  }

  const computedImageHeight = cardHeight ? Math.round(cardHeight * 0.72) : Math.round(cardWidth * 1.06);

  return (
    <TouchableOpacity
      style={[
        styles.cardContainer,
        {
          width: cardWidth,
          borderColor: 'rgba(233, 228, 220, 0.10)',
          backgroundColor: '#111216',
        },
      ]}
      activeOpacity={0.88}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`View profile of ${fullName}, status: ${actionLabel}`}
    >
      {/* Clean Unobstructed Portrait Photograph (Zero Text Overlays) */}
      <View style={[styles.photoWrap, { height: computedImageHeight, backgroundColor: '#191B20' }]}>
        {avatarUrl ? (
          <Image
            source={{ uri: avatarUrl }}
            style={styles.backgroundImage}
            resizeMode="cover"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <View style={styles.fallbackAvatar}>
            <Text style={styles.fallbackInitials}>{getInitials(fullName) || 'M'}</Text>
          </View>
        )}
      </View>

      {/* Editorial Info & Connect Action Below Photograph */}
      <View style={styles.infoFooter}>
        <View style={styles.infoLeft}>
          <Text style={styles.nameText} numberOfLines={1}>
            {fullName}
          </Text>
          {visibleHobbies.length > 0 ? (
            <View style={styles.hobbiesContainer}>
              {visibleHobbies.map((hName, idx) => (
                <View key={idx} style={styles.hobbyBadge}>
                  <Text style={styles.hobbyName} numberOfLines={1}>
                    {hName}
                  </Text>
                </View>
              ))}
            </View>
          ) : profile.city ? (
            <Text style={styles.cityMeta} numberOfLines={1}>
              {profile.city}
            </Text>
          ) : null}
        </View>

        <TouchableOpacity
          style={[
            styles.circularConnectBtn,
            isFriends && styles.circularConnectBtnFriends,
            isRequested && styles.circularConnectBtnRequested,
            isUnavailable && styles.circularConnectBtnUnavailable,
          ]}
          onPress={(e) => {
            e.stopPropagation?.();
            if (!isUnavailable) onConnect();
          }}
          disabled={isConnecting || isUnavailable}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          {isConnecting ? (
            <ActivityIndicator size="small" color={isFriends || isRequested ? '#E9E4DC' : '#000000'} />
          ) : (
            <Ionicons
              name={actionIcon}
              size={15}
              color={isFriends || isRequested || isUnavailable ? '#E9E4DC' : '#000000'}
            />
          )}
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  cardContainer: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  photoWrap: {
    width: '100%',
    overflow: 'hidden',
  },
  backgroundImage: {
    width: '100%',
    height: '100%',
  },
  fallbackAvatar: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackInitials: {
    fontFamily: FontFamily.bold,
    fontSize: 24,
    color: '#9E9A93',
  },
  infoFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 11,
    paddingVertical: 11,
    gap: 8,
  },
  infoLeft: {
    flex: 1,
    minWidth: 0,
  },
  nameText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
    color: '#E9E4DC',
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  cityMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#8E8A84',
  },
  hobbiesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    alignItems: 'center',
  },
  hobbyBadge: {
    backgroundColor: '#191B20',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.10)',
    maxWidth: 84,
  },
  hobbyName: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: '#9E9A93',
  },
  circularConnectBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E5C49A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circularConnectBtnFriends: {
    backgroundColor: '#263D52',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.16)',
  },
  circularConnectBtnRequested: {
    backgroundColor: '#191B20',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233, 228, 220, 0.16)',
  },
  circularConnectBtnUnavailable: {
    backgroundColor: '#191B20',
    opacity: 0.5,
  },
});

export default PeoplePortraitCard;
