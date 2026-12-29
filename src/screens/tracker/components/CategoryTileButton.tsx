// src/screens/tracker/components/CategoryTileButton.tsx
// Compact square tile for Explore by Category (Sports, Fitness, Outdoor, Creative, Learning, Lifestyle)

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';

interface CategoryTileButtonProps {
  label: string;
  icon: string;
  accentColor: string;
  bgColor: string;
  onPress: () => void;
}

export const CategoryTileButton = React.memo(function CategoryTileButton({
  label,
  icon,
  accentColor,
  bgColor,
  onPress,
}: CategoryTileButtonProps) {
  return (
    <TouchableOpacity
      style={styles.container}
      activeOpacity={0.8}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Explore category ${label}`}
    >
      <View style={[styles.iconBox, { backgroundColor: bgColor }]}>
        <Ionicons name={icon as any} size={20} color={accentColor} />
      </View>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginRight: 10,
    width: 58,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  label: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
  },
});

