// InterestCategoryChip — Rounded category tile for Section B: Explore by Interest
// Electric-blue styling on dark backgrounds matching the locked reference specification

import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';

const BLUE_ACCENT = '#A6BB58';
const BLUE_ACCENT_BG = '#1E2510';
const BLUE_ACCENT_BORDER = '#3D4D18';
const TILE_BG = '#0C111A';
const TILE_BORDER = 'rgba(255,255,255,0.08)';
const TEXT_ACTIVE = '#FFFFFF';
const TEXT_INACTIVE = '#8E96A4';

export interface CategoryItem {
  id: string; // 'all' or hobby id or category slug
  label: string;
  iconName: keyof typeof Ionicons.glyphMap;
  hobbyId?: string;
}

interface InterestCategoryChipProps {
  item: CategoryItem;
  isSelected: boolean;
  onSelect: (item: CategoryItem) => void;
}

export function getCategoryIcon(name: string): keyof typeof Ionicons.glyphMap {
  const lower = name.toLowerCase().trim();
  if (lower === 'all') return 'sparkles-outline';
  if (lower.includes('sport')) return 'football-outline';
  if (lower.includes('football') || lower.includes('soccer')) return 'football-outline';
  if (lower.includes('game') || lower.includes('gaming') || lower.includes('esports')) return 'game-controller-outline';
  if (lower.includes('art') || lower.includes('craft') || lower.includes('paint') || lower.includes('draw')) return 'color-palette-outline';
  if (lower.includes('music') || lower.includes('sing') || lower.includes('guitar')) return 'musical-notes-outline';
  if (lower.includes('fit') || lower.includes('gym') || lower.includes('workout') || lower.includes('crossfit')) return 'barbell-outline';
  if (lower.includes('trek') || lower.includes('hike') || lower.includes('trail') || lower.includes('outdoor')) return 'trail-sign-outline';
  if (lower.includes('dance')) return 'body-outline';
  if (lower.includes('swim')) return 'water-outline';
  if (lower.includes('badminton') || lower.includes('tennis') || lower.includes('pickleball')) return 'tennisball-outline';
  if (lower.includes('read') || lower.includes('book')) return 'book-outline';
  if (lower.includes('photo')) return 'camera-outline';
  if (lower.includes('cook') || lower.includes('baking')) return 'restaurant-outline';
  if (lower.includes('board') || lower.includes('chess')) return 'cube-outline';
  return 'heart-outline';
}

export const InterestCategoryChip = React.memo(function InterestCategoryChip({
  item,
  isSelected,
  onSelect,
}: InterestCategoryChipProps) {
  return (
    <TouchableOpacity
      style={[
        styles.tile,
        isSelected ? styles.tileSelected : styles.tileUnselected,
      ]}
      onPress={() => onSelect(item)}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={`Category ${item.label}`}
    >
      <View
        style={[
          styles.iconCircle,
          isSelected ? styles.iconCircleSelected : styles.iconCircleUnselected,
        ]}
      >
        <Ionicons
          name={item.iconName}
          size={18}
          color={isSelected ? BLUE_ACCENT : TEXT_INACTIVE}
        />
      </View>
      <Text
        style={[
          styles.label,
          isSelected ? styles.labelSelected : styles.labelUnselected,
        ]}
        numberOfLines={1}
      >
        {item.label}
      </Text>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    marginRight: 10,
    minWidth: 72,
    borderWidth: 1.5,
  },
  tileUnselected: {
    backgroundColor: TILE_BG,
    borderColor: TILE_BORDER,
  },
  tileSelected: {
    backgroundColor: BLUE_ACCENT_BG,
    borderColor: BLUE_ACCENT_BORDER,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  iconCircleUnselected: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  iconCircleSelected: {
    backgroundColor: 'rgba(166,187,88,0.18)',
  },
  label: {
    fontSize: 12,
    fontFamily: FontFamily.medium,
    textAlign: 'center',
  },
  labelUnselected: {
    color: TEXT_INACTIVE,
  },
  labelSelected: {
    color: TEXT_ACTIVE,
    fontFamily: FontFamily.bold,
  },
});
