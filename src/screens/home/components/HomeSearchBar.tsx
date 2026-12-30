// HomeSearchBar — Prominent rounded search bar below Home Header matching FORAY reference
// Placeholder: "Search activities, people, communities..."

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing } from '../../../theme';
import { useGlassTokens } from '../../../components/ui';

interface HomeSearchBarProps {
  onPress: () => void;
  onPressFilter?: () => void;
  placeholder?: string;
  hasActiveFilter?: boolean;
}

const FORAY_GREEN = '#22C55E';

export const HomeSearchBar = React.memo(function HomeSearchBar({
  onPress,
  onPressFilter,
  placeholder = 'Search activities, people, communities...',
  hasActiveFilter = false,
}: HomeSearchBarProps) {
  const glass = useGlassTokens();
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width >= 960;

  return (
    <View style={[styles.container, isDesktopWeb && styles.containerDesktop]}>
      <View
        style={[
          styles.searchBar,
          isDesktopWeb && styles.searchBarDesktop,
          {
            backgroundColor: glass.isDark ? '#0C0F14' : glass.surfaceBg.primary,
            borderColor: glass.isDark ? 'rgba(255, 255, 255, 0.10)' : glass.borderColor.primary,
          },
        ]}
      >
        <TouchableOpacity
          style={styles.searchMainArea}
          onPress={onPress}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Search activities, people, communities"
        >
          <Ionicons
            name="search-outline"
            size={19}
            color={glass.textMuted}
            style={styles.searchIcon}
          />
          <Text
            style={[styles.placeholderText, { color: glass.textMuted }]}
            numberOfLines={1}
          >
            {placeholder}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.filterButton}
          onPress={onPressFilter || onPress}
          activeOpacity={0.75}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Search filters"
        >
          <Ionicons
            name="options-outline"
            size={18}
            color={hasActiveFilter ? FORAY_GREEN : glass.textSecondary}
          />
          {hasActiveFilter && <View style={styles.activeFilterDot} />}
        </TouchableOpacity>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[4],
    marginTop: Spacing[1],
    marginBottom: Spacing[3],
  },
  containerDesktop: {
    paddingHorizontal: 0,
    marginTop: 4,
    marginBottom: 22,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 16,
    height: 48,
  },
  searchBarDesktop: {
    maxWidth: 520,
    height: 44,
    borderRadius: 14,
  },
  searchMainArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  searchIcon: {
    marginRight: 10,
  },
  placeholderText: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    letterSpacing: -0.1,
  },
  filterButton: {
    padding: 4,
    marginLeft: 8,
    position: 'relative',
  },
  activeFilterDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: FORAY_GREEN,
  },
});
