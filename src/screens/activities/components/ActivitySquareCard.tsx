// ActivitySquareCard — Recommendation card: full-bleed photo, gradient, theme-aware
// FORAY Design System: image-first, no card borders on photos

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { FontFamily } from '../../../theme';
import { useAppTheme } from '../../../theme/ThemeContext';

export interface ActivitySquareCardData {
  id: string;
  title: string;
  tag: string;
  imageUrl: string;
  isBookmarked?: boolean;
}

interface ActivitySquareCardProps {
  data: ActivitySquareCardData;
  onPress: () => void;
  onBookmark?: () => void;
}

export const ActivitySquareCard = React.memo(function ActivitySquareCard({
  data,
  onPress,
  onBookmark,
}: ActivitySquareCardProps) {
  const { colors } = useAppTheme();
  const { title, tag, imageUrl, isBookmarked = false } = data;

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={onPress}
      activeOpacity={0.9}
      accessibilityRole="button"
      accessibilityLabel={`Recommendation: ${title}`}
    >
      <Image source={{ uri: imageUrl }} style={styles.image} resizeMode="cover" />

      <LinearGradient
        colors={['rgba(0,0,0,0.0)', 'rgba(5,5,5,0.5)', 'rgba(5,5,5,0.92)']}
        locations={[0, 0.5, 1]}
        style={styles.gradient}
      />

      {/* Top Right Heart */}
      {onBookmark && (
        <TouchableOpacity
          onPress={(e) => {
            e.stopPropagation();
            onBookmark();
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.heartBtn}
          accessibilityRole="button"
          accessibilityLabel={isBookmarked ? 'Unfavorite' : 'Favorite'}
        >
          <Ionicons
            name={isBookmarked ? 'heart' : 'heart-outline'}
            size={15}
            color={isBookmarked ? colors.accent : '#FFFFFF'}
          />
        </TouchableOpacity>
      )}

      {/* Bottom Content */}
      <View style={styles.bottomCol}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.tagPill}>
          <Text style={styles.tagText}>{tag}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    width: 132,
    height: 132,
    borderRadius: 14,
    overflow: 'hidden',
    marginRight: 10,
    position: 'relative',
    justifyContent: 'space-between',
  },
  image: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  gradient: {
    ...StyleSheet.absoluteFill,
  },
  heartBtn: {
    alignSelf: 'flex-end',
    margin: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomCol: {
    padding: 8,
    paddingTop: 0,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#FFFFFF',
    marginBottom: 4,
    letterSpacing: -0.1,
  },
  tagPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  tagText: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    color: 'rgba(255,255,255,0.75)',
  },
});
