// src/screens/tracker/components/PopularActivityCard.tsx
// 2-column image-led card with image top half, title, tracking summary and arrow button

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

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 42) / 2;
const IMAGE_HEIGHT = 90;

interface PopularActivityCardProps {
  name: string;
  trackingSummary: string;
  icon: string;
  coverImage: string;
  iconColor?: string;
  onPress: () => void;
}

export const PopularActivityCard = React.memo(function PopularActivityCard({
  name,
  trackingSummary,
  icon,
  coverImage,
  iconColor = '#A6BB58',
  onPress,
}: PopularActivityCardProps) {
  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.88}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Select ${name}`}
    >
      {/* Top Image Container */}
      <View style={styles.imageContainer}>
        <Image source={{ uri: coverImage }} style={styles.image} resizeMode="cover" />
        <View style={styles.overlay} />
      </View>

      {/* Bottom Content Area */}
      <View style={styles.bottomArea}>
        <View style={styles.rowTop}>
          <View style={styles.iconCircle}>
            <Ionicons name={icon as any} size={15} color={iconColor} />
          </View>
          <View style={styles.textCol}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            <Text style={styles.summary} numberOfLines={1}>
              {trackingSummary}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={14} color="#64748B" style={styles.arrowIcon} />
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    backgroundColor: '#0C111A',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 12,
  },
  imageContainer: {
    width: '100%',
    height: IMAGE_HEIGHT,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5, 5, 5, 0.25)',
  },
  bottomArea: {
    padding: 10,
    backgroundColor: '#0C111A',
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  textCol: {
    flex: 1,
  },
  name: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  summary: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: '#94A3B8',
  },
  arrowIcon: {
    marginLeft: 4,
  },
});
