// DesktopSidebar — Persistent left navigation rail for desktop web (>= 960px).
// Preserves FORAY's exact obsidian, ivory (#F5F0E8), and champagne (#C9A96E) design language.

import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Pressable,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { FontFamily } from '../../theme';
import { useAuth } from '../../hooks/useAuth';

export const DESKTOP_SIDEBAR_WIDTH = 240;

const LOGO_IMAGE = require('../../assets/images/foray_emblem.png');

const IVORY = '#F5F0E8';
const CHAMPAGNE = '#C9A96E';
const MUTED = '#8A8780';

interface NavItem {
  routeName: string;
  label: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  inactiveIcon: keyof typeof Ionicons.glyphMap;
}

const PRIMARY_NAV: NavItem[] = [
  { routeName: 'HomeTab', label: 'Home', activeIcon: 'home', inactiveIcon: 'home-outline' },
  { routeName: 'DiscoverTab', label: 'Discover', activeIcon: 'compass', inactiveIcon: 'compass-outline' },
  { routeName: 'ChatListTab', label: 'Chat', activeIcon: 'chatbubble-ellipses', inactiveIcon: 'chatbubble-ellipses-outline' },
  { routeName: 'ProfileTab', label: 'Profile', activeIcon: 'person', inactiveIcon: 'person-outline' },
];

interface DesktopSidebarProps extends BottomTabBarProps {
  unreadCount?: number;
  onCreatePress?: () => void;
}

export function DesktopSidebar({
  state,
  navigation,
  unreadCount = 0,
  onCreatePress,
}: DesktopSidebarProps) {
  const { user } = useAuth();
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const activeRouteName = state.routes[state.index]?.name;
  const userEmail = user?.email ?? '';
  const userDisplay =
    (user?.user_metadata?.first_name as string | undefined) ||
    (user?.user_metadata?.full_name as string | undefined) ||
    (userEmail ? userEmail.split('@')[0] : 'Account');
  const userInitial = (userDisplay.trim()[0] || 'F').toUpperCase();

  const navigateTo = (routeName: string) => {
    const route = state.routes.find((r) => r.name === routeName);
    if (!route) return;
    const isFocused = activeRouteName === routeName;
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
    <View style={styles.sidebar} accessibilityRole="tablist">
      {/* Brand header */}
      <Pressable
        onPress={() => navigateTo('HomeTab')}
        style={styles.brandRow}
        accessibilityRole="link"
        accessibilityLabel="FORAY Home"
      >
        <Image source={LOGO_IMAGE} style={styles.logo} resizeMode="contain" />
        <Text style={styles.brandText}>Foray</Text>
      </Pressable>

      {/* Primary navigation */}
      <View style={styles.navList}>
        {PRIMARY_NAV.map((item) => {
          const isActive = activeRouteName === item.routeName;
          const isHovered = hoveredKey === item.routeName;
          const showBadge = item.routeName === 'ChatListTab' && unreadCount > 0;

          return (
            <Pressable
              key={item.routeName}
              onPress={() => navigateTo(item.routeName)}
              onHoverIn={() => setHoveredKey(item.routeName)}
              onHoverOut={() => setHoveredKey((k) => (k === item.routeName ? null : k))}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={item.label}
              style={[
                styles.navItem,
                isActive && styles.navItemActive,
                !isActive && isHovered && styles.navItemHovered,
              ]}
            >
              {isActive && <View style={styles.activeBar} />}
              <Ionicons
                name={isActive ? item.activeIcon : item.inactiveIcon}
                size={20}
                color={isActive ? IVORY : isHovered ? '#D5D1C8' : MUTED}
              />
              <Text
                style={[
                  styles.navLabel,
                  isActive && styles.navLabelActive,
                  !isActive && isHovered && styles.navLabelHovered,
                ]}
              >
                {item.label}
              </Text>
              {showBadge && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}

        {/* Dedicated Create action matching FORAY's champagne accent */}
        <Pressable
          onPress={() => {
            if (onCreatePress) {
              onCreatePress();
            } else {
              navigateTo('CreateTab');
            }
          }}
          onHoverIn={() => setHoveredKey('create')}
          onHoverOut={() => setHoveredKey((k) => (k === 'create' ? null : k))}
          accessibilityRole="button"
          accessibilityLabel="Create"
          style={[
            styles.createButton,
            hoveredKey === 'create' && styles.createButtonHovered,
          ]}
        >
          <Ionicons name="add" size={19} color={CHAMPAGNE} />
          <Text style={styles.createButtonText}>Create</Text>
        </Pressable>
      </View>

      {/* Footer user summary */}
      <View style={styles.footer}>
        <Pressable
          onPress={() => navigateTo('ProfileTab')}
          onHoverIn={() => setHoveredKey('user')}
          onHoverOut={() => setHoveredKey((k) => (k === 'user' ? null : k))}
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          style={[styles.userCard, hoveredKey === 'user' && styles.userCardHovered]}
        >
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitial}>{userInitial}</Text>
          </View>
          <View style={styles.userMeta}>
            <Text style={styles.userName} numberOfLines={1}>
              {userDisplay}
            </Text>
            {userEmail ? (
              <Text style={styles.userEmail} numberOfLines={1}>
                {userEmail}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <Text style={styles.copyright}>© 2026 FORAY</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: DESKTOP_SIDEBAR_WIDTH,
    flexShrink: 0,
    alignSelf: 'stretch',
    backgroundColor: '#07080B',
    borderRightWidth: 1,
    borderRightColor: 'rgba(245, 240, 232, 0.08)',
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 20,
    justifyContent: 'space-between',
    ...Platform.select({
      web: {
        height: '100vh' as any,
        position: 'sticky' as any,
        top: 0,
      },
    }),
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 28,
  },
  logo: {
    width: 34,
    height: 34,
    borderRadius: 9,
  },
  brandText: {
    fontFamily: FontFamily.bold,
    fontSize: 21,
    color: IVORY,
    letterSpacing: -0.5,
  },
  navList: {
    flex: 1,
    gap: 4,
  },
  navItem: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  navItemActive: {
    backgroundColor: '#14171D',
  },
  navItemHovered: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  activeBar: {
    position: 'absolute',
    left: 0,
    top: 12,
    bottom: 12,
    width: 3,
    borderRadius: 2,
    backgroundColor: IVORY,
  },
  navLabel: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 15,
    color: MUTED,
    letterSpacing: -0.1,
  },
  navLabelActive: {
    fontFamily: FontFamily.semiBold,
    color: IVORY,
  },
  navLabelHovered: {
    color: '#D5D1C8',
  },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: CHAMPAGNE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#08090C',
  },
  createButton: {
    marginTop: 18,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#1A1816',
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.36)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  createButtonHovered: {
    backgroundColor: '#231F1B',
    borderColor: 'rgba(201, 169, 110, 0.6)',
  },
  createButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
    color: CHAMPAGNE,
    letterSpacing: 0.1,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(245, 240, 232, 0.06)',
    paddingTop: 14,
    gap: 10,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 12,
  },
  userCardHovered: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#191B20',
    borderWidth: 1,
    borderColor: 'rgba(245, 240, 232, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: IVORY,
  },
  userMeta: {
    flex: 1,
    minWidth: 0,
  },
  userName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
    color: IVORY,
  },
  userEmail: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: MUTED,
    marginTop: 1,
  },
  copyright: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#57544E',
    paddingHorizontal: 8,
    letterSpacing: 0.3,
  },
});
