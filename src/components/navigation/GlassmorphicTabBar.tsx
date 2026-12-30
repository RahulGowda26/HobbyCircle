// src/components/navigation/GlassmorphicTabBar.tsx
// Global Floating Bottom Navigation Bar — Premium Editorial Obsidian Capsule
// Destinations preserved: Home, Discover, Create, Chat, Profile

import React, { useRef, useEffect, useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialIcons, Feather } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { FontFamily, useAppTheme } from '../../theme';

export const FLOATING_TAB_BAR_HEIGHT = 66;
export const FLOATING_TAB_BAR_MARGIN = 16;

const IVORY = '#F5F0E8';
const CHAMPAGNE = '#C9A96E';
const MUTED_GREY = '#78756E';

/**
 * Computes the exact bottom offset for the floating tab bar capsule across platforms
 */
export function getTabBarBottomOffset(insetsBottom: number = 0): number {
  if (Platform.OS === 'ios') {
    return Math.max(insetsBottom, 14) + 6;
  }
  return insetsBottom > 0 ? insetsBottom + 8 : 12;
}

/**
 * Global helper to compute scroll content padding so content ends completely above the floating nav bar
 */
export function getBottomScrollPadding(insetsBottom: number = 0): number {
  const bottomOffset = getTabBarBottomOffset(insetsBottom);
  return FLOATING_TAB_BAR_HEIGHT + bottomOffset + 36;
}

interface GlassmorphicTabBarProps extends BottomTabBarProps {
  onCreatePress?: () => void;
}

type IconFamily = 'Ionicons' | 'MaterialIcons' | 'Feather';

interface TabItemConfig {
  label: string;
  family: IconFamily;
  activeIcon: string;
  inactiveIcon: string;
  iconSize: number;
}

const TAB_CONFIGS: Record<string, TabItemConfig> = {
  HomeTab: {
    label: 'Home',
    family: 'Ionicons',
    activeIcon: 'home',
    inactiveIcon: 'home-outline',
    iconSize: 20,
  },
  DiscoverTab: {
    label: 'Discover',
    family: 'Ionicons',
    activeIcon: 'compass',
    inactiveIcon: 'compass-outline',
    iconSize: 20,
  },
  CreateTab: {
    label: 'Create',
    family: 'Ionicons',
    activeIcon: 'add',
    inactiveIcon: 'add',
    iconSize: 20,
  },
  ChatListTab: {
    label: 'Chat',
    family: 'Ionicons',
    activeIcon: 'chatbubble-ellipses',
    inactiveIcon: 'chatbubble-ellipses-outline',
    iconSize: 19,
  },
  ProfileTab: {
    label: 'Profile',
    family: 'Ionicons',
    activeIcon: 'person',
    inactiveIcon: 'person-outline',
    iconSize: 19,
  },
};

function renderTabIcon(
  family: IconFamily,
  iconName: string,
  size: number,
  color: string
) {
  switch (family) {
    case 'MaterialIcons':
      return <MaterialIcons name={iconName as any} size={size} color={color} />;
    case 'Feather':
      return <Feather name={iconName as any} size={size} color={color} />;
    case 'Ionicons':
    default:
      return <Ionicons name={iconName as any} size={size} color={color} />;
  }
}

export function GlassmorphicTabBar({
  state,
  navigation,
}: GlassmorphicTabBarProps) {
  const { isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const bottomOffset = getTabBarBottomOffset(insets.bottom);

  const tabRoutes = state.routes;

  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const isVisibleRef = useRef(true);
  const [pointerEvents, setPointerEvents] = useState<'box-none' | 'none'>('box-none');

  const animateIn = useCallback(() => {
    if (isVisibleRef.current) return;
    isVisibleRef.current = true;
    setPointerEvents('box-none');
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        damping: 20,
        mass: 0.8,
        stiffness: 150,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  }, [translateY, opacity]);

  const animateOut = useCallback(() => {
    if (!isVisibleRef.current) return;
    isVisibleRef.current = false;
    setPointerEvents('none');
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 90,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start();
  }, [translateY, opacity]);

  useEffect(() => {
    const parentNav = navigation.getParent?.();
    if (!parentNav) return;

    const checkVisibility = () => {
      const parentState = (parentNav as any).getState?.();
      if (!parentState) return;
      const activeScreenName = parentState.routes[parentState.index]?.name;
      const shouldBeVisible =
        activeScreenName === 'MainTabs' || activeScreenName === 'NearbyActivities';

      if (shouldBeVisible) {
        animateIn();
      } else {
        animateOut();
      }
    };

    checkVisibility();

    const unsubscribe = (parentNav as any).addListener?.('state', () => {
      checkVisibility();
    });

    return () => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, [navigation, animateIn, animateOut]);

  return (
    <Animated.View
      pointerEvents={pointerEvents}
      style={[
        styles.outerContainer,
        {
          bottom: bottomOffset,
          transform: [{ translateY }],
          opacity,
        },
      ]}
    >
      <View
        style={[
          styles.floatingCapsule,
          {
            backgroundColor: isDark ? 'rgba(10, 10, 12, 0.92)' : 'rgba(255, 255, 255, 0.92)',
            borderColor: isDark ? 'rgba(245, 240, 232, 0.11)' : 'rgba(15, 23, 42, 0.09)',
          },
        ]}
      >
        <View style={styles.tabsRow}>
          {tabRoutes.map((route, index) => {
            const isFocused = state.index === index;
            const routeName = route.name;
            const config = TAB_CONFIGS[routeName];

            if (!config) return null;

            const isCreate = routeName === 'CreateTab';
            const iconName = isFocused ? config.activeIcon : config.inactiveIcon;
            const activeColor = isDark ? IVORY : '#0F172A';
            const inactiveColor = isDark ? MUTED_GREY : '#64748B';

            const handlePress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                if (routeName === 'DiscoverTab') {
                  navigation.navigate(route.name, { resetToGateway: Date.now() });
                } else {
                  navigation.navigate(route.name);
                }
              }
            };

            return (
              <TouchableOpacity
                key={route.key}
                style={styles.tabItem}
                onPress={handlePress}
                activeOpacity={0.75}
                accessibilityRole="tab"
                accessibilityState={{ selected: isFocused }}
                accessibilityLabel={config.label}
              >
                {isCreate ? (
                  <View
                    style={[
                      styles.createPill,
                      {
                        backgroundColor: isDark ? '#1A1816' : '#F1F5F9',
                        borderColor: isFocused
                          ? CHAMPAGNE
                          : isDark
                            ? 'rgba(201, 169, 110, 0.36)'
                            : 'rgba(15, 23, 42, 0.16)',
                      },
                    ]}
                  >
                    {renderTabIcon(
                      config.family,
                      iconName,
                      config.iconSize,
                      isDark ? CHAMPAGNE : activeColor
                    )}
                  </View>
                ) : (
                  renderTabIcon(
                    config.family,
                    iconName,
                    config.iconSize,
                    isFocused ? activeColor : inactiveColor
                  )
                )}

                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    isFocused
                      ? [styles.tabLabelActive, { color: activeColor }]
                      : [styles.tabLabelInactive, { color: inactiveColor }],
                  ]}
                >
                  {config.label}
                </Text>

                <View
                  style={[
                    styles.activeIndicator,
                    {
                      backgroundColor: isFocused && !isCreate ? activeColor : 'transparent',
                    },
                  ]}
                />
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    position: 'absolute',
    left: FLOATING_TAB_BAR_MARGIN,
    right: FLOATING_TAB_BAR_MARGIN,
    zIndex: 999,
    alignItems: 'center',
  },
  floatingCapsule: {
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 520 : undefined,
    height: FLOATING_TAB_BAR_HEIGHT,
    borderRadius: FLOATING_TAB_BAR_HEIGHT / 2,
    overflow: 'hidden',
    borderWidth: 1,
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.65,
        shadowRadius: 20,
      },
      android: {
        elevation: 16,
      },
      web: {
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.65)',
      } as any,
    }),
  },
  tabsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 6,
    paddingBottom: 4,
  },
  createPill: {
    width: 34,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    marginTop: 3,
    letterSpacing: -0.1,
  },
  tabLabelInactive: {
    fontFamily: FontFamily.medium,
  },
  tabLabelActive: {
    fontFamily: FontFamily.bold,
  },
  activeIndicator: {
    width: 18,
    height: 2.5,
    borderRadius: 1.5,
    marginTop: 3,
  },
});
