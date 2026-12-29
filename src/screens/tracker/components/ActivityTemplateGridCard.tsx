// src/screens/tracker/components/ActivityTemplateGridCard.tsx
// Screen 4: 2-column photography template card with icon badge and category tag

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import type { ActivityTemplateItem } from '../../../types/activity-tracker';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 48) / 2;
const CARD_HEIGHT = 160;

interface ActivityTemplateGridCardProps {
  template: ActivityTemplateItem;
  onPress: () => void;
}

export const ActivityTemplateGridCard = React.memo(function ActivityTemplateGridCard({
  template,
  onPress,
}: ActivityTemplateGridCardProps) {
  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.88}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Select template ${template.name}`}
    >
      <Image
        source={{ uri: template.coverImage }}
        style={styles.coverImage}
        resizeMode="cover"
      />
      <View style={styles.overlay} />

      {/* Top Left Icon */}
      <View style={styles.iconCircle}>
        <Ionicons name={(template.icon as any) || 'fitness-outline'} size={15} color="#A6BB58" />
        <Ionicons name={(template.icon as any) || 'fitness-outline'} size={15} color="#A6BB58" />
      </View>

      {/* Bottom Label */}
      <View style={styles.bottomContainer}>
        <Text style={styles.name} numberOfLines={1}>
          {template.name}
        </Text>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#0C111A',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5, 7, 10, 0.38)',
  },
  iconCircle: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(204, 255, 0, 0.3)',
  },
  bottomContainer: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
  },
  name: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
