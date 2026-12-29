// ActivityCategoryCard — Reusable image-led card for Activity Categories
// Supports both 'grid' (2-column on Activities Home) and 'row' (full image-led card on Activity Categories screen)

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
import { LinearGradient } from 'expo-linear-gradient';
import { FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import type { ActivityCategoryConfig } from '../../../constants/activityCategories';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface ActivityCategoryCardProps {
  category: ActivityCategoryConfig;
  onPress: () => void;
  variant?: 'grid' | 'row';
  activityCount?: number;
}

export function ActivityCategoryCard({
  category,
  onPress,
  variant = 'grid',
  activityCount,
}: ActivityCategoryCardProps) {
  const count = activityCount !== undefined ? activityCount : category.sampleActivityCount;

  if (variant === 'row') {
    return (
      <TouchableOpacity
        style={styles.rowContainer}
        onPress={onPress}
        activeOpacity={0.88}
        accessibilityRole="button"
        accessibilityLabel={`Category: ${category.name}`}
      >
        <Image source={{ uri: category.image }} style={styles.rowImage} resizeMode="cover" />

        <LinearGradient
          colors={['rgba(8, 13, 20, 0.2)', 'rgba(8, 13, 20, 0.7)', 'rgba(8, 13, 20, 0.96)']}
          locations={[0, 0.45, 1]}
          style={styles.rowGradient}
        />

        {/* Content */}
        <View style={styles.rowContent}>
          <View style={styles.rowTopBar}>
            <View style={styles.iconCircle}>
              <Ionicons name={category.icon as any} size={18} color="#F5F7FA" />
            </View>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{count} sessions</Text>
            </View>
          </View>

          <View style={styles.rowBottomInfo}>
            <Text style={styles.rowTitle}>{category.name}</Text>
            <Text style={styles.rowTagline}>{category.tagline}</Text>
            <Text style={styles.rowDescription} numberOfLines={2}>
              {category.description}
            </Text>

            {/* Hobby Pill Tags */}
            <View style={styles.hobbiesRow}>
              {category.hobbies.slice(0, 4).map((h) => (
                <View key={h} style={styles.hobbyChip}>
                  <Text style={styles.hobbyChipText}>{h}</Text>
                </View>
              ))}
              {category.hobbies.length > 4 && (
                <View style={styles.hobbyChipMore}>
                  <Text style={styles.hobbyChipText}>+{category.hobbies.length - 4}</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        <View style={styles.arrowIconContainer}>
          <Ionicons name="chevron-forward" size={18} color="#F5F7FA" />
        </View>
      </TouchableOpacity>
    );
  }

  // Grid layout (for Activities Home 2-col explore section)
  return (
    <TouchableOpacity
      style={styles.gridContainer}
      onPress={onPress}
      activeOpacity={0.88}
      accessibilityRole="button"
      accessibilityLabel={`Category: ${category.name}`}
    >
      <Image source={{ uri: category.image }} style={styles.gridImage} resizeMode="cover" />

      <LinearGradient
        colors={['rgba(8, 13, 20, 0.1)', 'rgba(8, 13, 20, 0.65)', 'rgba(8, 13, 20, 0.94)']}
        locations={[0, 0.5, 1]}
        style={styles.gridGradient}
      />

      <View style={styles.gridContent}>
        <View style={styles.gridIconCircle}>
          <Ionicons name={category.icon as any} size={16} color="#F5F7FA" />
        </View>

        <View>
          <Text style={styles.gridTitle} numberOfLines={1}>
            {category.name}
          </Text>
          <Text style={styles.gridCount}>{count} activities</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  // Grid styles (2-column)
  gridContainer: {
    flex: 1,
    height: 124,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    position: 'relative',
    justifyContent: 'space-between',
    padding: 10,
  },
  gridImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  gridGradient: {
    ...StyleSheet.absoluteFill,
  },
  gridContent: {
    flex: 1,
    justifyContent: 'space-between',
  },
  gridIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(37, 43, 53, 0.85)',
    borderWidth: 1,
    borderColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: '#F5F7FA',
    marginBottom: 2,
  },
  gridCount: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#A4AFBF',
  },

  // Row styles (Image-led full card for Categories Screen)
  rowContainer: {
    width: '100%',
    height: 174,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
    marginBottom: 14,
    position: 'relative',
    justifyContent: 'space-between',
  },
  rowImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  rowGradient: {
    ...StyleSheet.absoluteFill,
  },
  rowContent: {
    flex: 1,
    padding: 14,
    justifyContent: 'space-between',
  },
  rowTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(37, 43, 53, 0.85)',
    borderWidth: 1,
    borderColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadge: {
    backgroundColor: 'rgba(17, 24, 35, 0.85)',
    borderWidth: 1,
    borderColor: '#1E2330',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  countBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#F5F7FA',
  },
  rowBottomInfo: {
    paddingRight: 28,
  },
  rowTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md + 1,
    color: '#F5F7FA',
    marginBottom: 2,
  },
  rowTagline: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#A4AFBF',
    marginBottom: 4,
  },
  rowDescription: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#A4AFBF',
    lineHeight: 16,
    marginBottom: 8,
  },
  hobbiesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  hobbyChip: {
    backgroundColor: 'rgba(37, 43, 53, 0.85)',
    borderWidth: 1,
    borderColor: '#1E2330',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: Radii.full,
  },
  hobbyChipMore: {
    backgroundColor: 'rgba(17, 24, 35, 0.8)',
    borderWidth: 1,
    borderColor: '#1E2330',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: Radii.full,
  },
  hobbyChipText: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: '#F5F7FA',
  },
  arrowIconContainer: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(37, 43, 53, 0.75)',
    borderWidth: 1,
    borderColor: '#1E2330',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
