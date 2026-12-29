// src/screens/people/components/SharedHobbyItemCard.tsx
// FORAY — Editorial Shared Hobby Row
// Displays natural-colour hobby photograph, hobby name, real matching people count,
// small permitted profile thumbnails, and subtle chevron on adaptive GlassSurface.

import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import { HOBBY_IMAGES } from '../../../constants/images';
import { GlassSurface, useGlassTokens } from '../../../components/ui';

export interface SharedHobbyData {
  id: string;
  name: string;
  hobbyId?: string;
  memberCountText: string;
  imageUrl?: string;
  avatars: string[];
}

interface SharedHobbyItemCardProps {
  hobby: SharedHobbyData;
  onPress: () => void;
}

export const SharedHobbyItemCard = React.memo(function SharedHobbyItemCard({
  hobby,
  onPress,
}: SharedHobbyItemCardProps) {
  const glass = useGlassTokens();
  const thumbnail =
    hobby.imageUrl ||
    HOBBY_IMAGES[hobby.name] ||
    'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=400&q=80';

  return (
    <GlassSurface
      level="primary"
      borderRadius={16}
      onPress={onPress}
      activeOpacity={0.82}
      style={styles.cardOuter}
      contentStyle={styles.cardInner}
      accessibilityRole="button"
      accessibilityLabel={`${hobby.name}, ${hobby.memberCountText}`}
    >
      <Image
        source={{ uri: thumbnail }}
        style={[styles.thumbnail, { backgroundColor: glass.mediaPlaceholderBg }]}
        resizeMode="cover"
      />

      <View style={styles.infoCol}>
        <Text style={[styles.hobbyName, { color: glass.textPrimary }]} numberOfLines={1}>
          {hobby.name}
        </Text>
        <Text style={[styles.memberCount, { color: glass.textSecondary }]} numberOfLines={1}>
          {hobby.memberCountText}
        </Text>
      </View>

      <View style={styles.rightRow}>
        {hobby.avatars.length > 0 && (
          <View style={styles.avatarStack}>
            {hobby.avatars.slice(0, 3).map((avUrl, idx) => (
              <Image
                key={idx}
                source={{ uri: avUrl }}
                style={[
                  styles.miniAvatar,
                  {
                    borderColor: glass.canvasBg,
                    marginLeft: idx === 0 ? 0 : -8,
                    zIndex: 3 - idx,
                  },
                ]}
              />
            ))}
          </View>
        )}
        <Ionicons name="chevron-forward" size={18} color={glass.textMuted} />
      </View>
    </GlassSurface>
  );
});

const styles = StyleSheet.create({
  cardOuter: {
    marginBottom: 10,
  },
  cardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  thumbnail: {
    width: 54,
    height: 54,
    borderRadius: 12,
  },
  infoCol: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
    gap: 3,
  },
  hobbyName: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    letterSpacing: -0.2,
  },
  memberCount: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
  },
});

export default SharedHobbyItemCard;
