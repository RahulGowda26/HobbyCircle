// src/screens/tracker/components/RecentActivityCard.tsx
// Compact square card for Recent Activities (Running, Gym, Reading, Badminton) matching Screen 1 Reference

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';

const CARD_WIDTH = 76;
const CARD_HEIGHT = 80;

interface RecentActivityCardProps {
  name: string;
  icon: string;
  coverImage: string;
  iconBgColor?: string;
  iconColor?: string;
  onPress: () => void;
}

export const RecentActivityCard = React.memo(function RecentActivityCard({
  name,
  icon,
  coverImage,
  iconBgColor = 'rgba(239, 68, 68, 0.25)',
  iconColor = '#EF4444',
  onPress,
}: RecentActivityCardProps) {
  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Select recent activity ${name}`}
    >
      <Image source={{ uri: coverImage }} style={styles.image} resizeMode="cover" />
      <View style={styles.overlay} />

      <View style={styles.bottomRow}>
        <View style={[styles.iconCircle, { backgroundColor: iconBgColor }]}>
          <Ionicons name={icon as any} size={11} color={iconColor} />
        </View>
        <Text style={styles.nameText} numberOfLines={1}>
          {name}
        </Text>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#12141C',
    marginRight: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    position: 'relative',
    justifyContent: 'flex-end',
  },
  image: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5, 7, 10, 0.35)',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
    backgroundColor: 'rgba(10, 12, 18, 0.75)',
  },
  iconCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 4,
  },
  nameText: {
    fontFamily: FontFamily.bold,
    fontSize: 10.5,
    color: '#FFFFFF',
    flex: 1,
  },
});
