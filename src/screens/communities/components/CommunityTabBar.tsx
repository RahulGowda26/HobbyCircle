// CommunityTabBar — Restrained navigation strip with white active underline
// Pure monochrome aesthetic matching Screen 1 reference

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { FontFamily, FontSize, Spacing } from '../../../theme';

export type CommunityTabType = 'home' | 'chat' | 'discussions' | 'activities' | 'members';

interface TabItem {
  key: CommunityTabType;
  label: string;
  badge?: number | string | null;
}

interface CommunityTabBarProps {
  activeTab: CommunityTabType;
  onTabChange: (tab: CommunityTabType) => void;
  memberCount?: number;
  unreadChatCount?: number;
  pendingActivitiesCount?: number;
}

export const CommunityTabBar = React.memo(function CommunityTabBar({
  activeTab,
  onTabChange,
  memberCount,
  unreadChatCount,
  pendingActivitiesCount,
}: CommunityTabBarProps) {
  const tabs: TabItem[] = [
    { key: 'home', label: 'Home' },
    { key: 'chat', label: 'Chat', badge: unreadChatCount && unreadChatCount > 0 ? unreadChatCount : null },
    { key: 'discussions', label: 'Discussions' },
    {
      key: 'activities',
      label: 'Activities',
      badge: pendingActivitiesCount && pendingActivitiesCount > 0 ? pendingActivitiesCount : null,
    },
    { key: 'members', label: 'Members', badge: memberCount !== undefined ? String(memberCount) : null },
  ];

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabItem, isActive && styles.activeTabItem]}
              onPress={() => onTabChange(tab.key)}
              activeOpacity={0.7}
            >
              <View style={styles.labelContainer}>
                <Text style={[styles.tabLabel, isActive && styles.activeTabLabel]}>
                  {tab.label}
                </Text>
                {tab.badge ? (
                  <View style={[styles.badge, isActive ? styles.activeBadge : styles.inactiveBadge]}>
                    <Text style={[styles.badgeText, isActive ? styles.activeBadgeText : styles.inactiveBadgeText]}>
                      {tab.badge}
                    </Text>
                  </View>
                ) : null}
              </View>
              {isActive && <View style={styles.activeIndicator} />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#050505',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  scrollContent: {
    flexDirection: 'row',
    paddingHorizontal: 8,
  },
  tabItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activeTabItem: {},
  labelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tabLabel: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: '#8E8E93',
  },
  activeTabLabel: {
    fontFamily: FontFamily.semiBold,
    color: '#FFFFFF',
  },
  badge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 10,
    minWidth: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inactiveBadge: {
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  activeBadge: {
    backgroundColor: '#101722',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  badgeText: {
    fontSize: 10.5,
    fontFamily: FontFamily.medium,
  },
  inactiveBadgeText: {
    color: '#8E8E93',
  },
  activeBadgeText: {
    color: '#FFFFFF',
  },
  activeIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 14,
    right: 14,
    height: 2.5,
    backgroundColor: '#A6BB58',
    borderRadius: 2,
  },
});
