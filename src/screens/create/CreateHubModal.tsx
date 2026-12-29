// src/screens/create/CreateHubModal.tsx
// FORAY — Create Hub (Apple-Inspired Design Language)
// Unified creation options for Activity, Hangout, Group Plan, Community, Post and Event.
// Preserves existing navigation, functionality and distinctive feature accent colors.

import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  StatusBar,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, FontFamily } from '../../theme';

export interface CreateHubModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectCreateActivity: () => void;
  onSelectCreateEvent?: () => void;
  onSelectCreateHangout: () => void;
  onSelectCreatePlan: () => void;
  onSelectCreateCommunity: () => void;
  onSelectCreatePost: (initialUri?: string, useCamera?: boolean) => void;
}

export const CreateHubModal = React.memo(function CreateHubModal({
  visible,
  onClose,
  onSelectCreateActivity,
  onSelectCreateEvent,
  onSelectCreateHangout,
  onSelectCreatePlan,
  onSelectCreateCommunity,
  onSelectCreatePost,
}: CreateHubModalProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();

  const actions = [
    {
      id: 'activity',
      title: 'Create Activity',
      description: 'Organise a structured activity, sport or hobby session',
      icon: 'fitness-outline' as keyof typeof Ionicons.glyphMap,
      color: '#69A8D6', // Sky Blue
      bgTint: isDark ? 'rgba(105, 168, 214, 0.14)' : 'rgba(105, 168, 214, 0.12)',
      badge: 'Popular',
      onPress: () => {
        onClose();
        setTimeout(onSelectCreateActivity, Platform.OS === 'android' ? 250 : 50);
      },
    },
    {
      id: 'hangout',
      title: 'Create Hangout',
      description: 'Organise an informal social gathering or casual meetup',
      icon: 'cafe-outline' as keyof typeof Ionicons.glyphMap,
      color: '#E5A17F', // Peach
      bgTint: isDark ? 'rgba(229, 161, 127, 0.14)' : 'rgba(229, 161, 127, 0.12)',
      onPress: () => {
        onClose();
        setTimeout(onSelectCreateHangout, Platform.OS === 'android' ? 250 : 50);
      },
    },
    {
      id: 'group_plan',
      title: 'Create Group Plan',
      description: 'Coordinate a plan with selected people and invitees',
      icon: 'calendar-outline' as keyof typeof Ionicons.glyphMap,
      color: '#A394CC', // Lavender
      bgTint: isDark ? 'rgba(163, 148, 204, 0.14)' : 'rgba(163, 148, 204, 0.12)',
      onPress: () => {
        onClose();
        setTimeout(onSelectCreatePlan, Platform.OS === 'android' ? 250 : 50);
      },
    },
    {
      id: 'community',
      title: 'Create Community',
      description: 'Build a group around a shared hobby, interest or purpose',
      icon: 'people-outline' as keyof typeof Ionicons.glyphMap,
      color: '#63B99A', // Mint
      bgTint: isDark ? 'rgba(99, 185, 154, 0.14)' : 'rgba(99, 185, 154, 0.12)',
      onPress: () => {
        onClose();
        setTimeout(onSelectCreateCommunity, Platform.OS === 'android' ? 250 : 50);
      },
    },
    {
      id: 'post',
      title: 'Create Post',
      description: 'Share a moment, thought, photo or update with your circle',
      icon: 'create-outline' as keyof typeof Ionicons.glyphMap,
      color: '#D8AD63', // Amber
      bgTint: isDark ? 'rgba(216, 173, 99, 0.14)' : 'rgba(216, 173, 99, 0.12)',
      onPress: () => {
        onClose();
        setTimeout(onSelectCreatePost, Platform.OS === 'android' ? 250 : 50);
      },
    },
    ...(onSelectCreateEvent
      ? [
          {
            id: 'event',
            title: 'Create Event',
            description: 'Host hackathons, conferences, workshops or large gatherings',
            icon: 'ticket-outline' as keyof typeof Ionicons.glyphMap,
            color: '#E58B83', // Coral
            bgTint: isDark ? 'rgba(229, 139, 131, 0.14)' : 'rgba(229, 139, 131, 0.12)',
            onPress: () => {
              onClose();
              setTimeout(onSelectCreateEvent, Platform.OS === 'android' ? 250 : 50);
            },
          },
        ]
      : []),
  ];

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

        {/* 1. Header: Back Arrow (<), Title "Create", Info button */}
        <View
          style={[
            styles.header,
            {
              paddingTop: insets.top + 8,
              borderBottomColor: colors.border,
            },
          ]}
        >
          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            activeOpacity={0.7}
            accessibilityLabel="Close create hub"
          >
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <View style={styles.headerTitleBox}>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Create</Text>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
              Bring people together
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.navCircleBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={() =>
              Alert.alert(
                'Create on FORAY',
                'Organise activities, informal hangouts, group plans with friends, new communities, or share moments with your circle.'
              )
            }
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            activeOpacity={0.7}
            accessibilityLabel="Creation info"
          >
            <Ionicons name="information-circle-outline" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* 2. Creation Action Cards */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 28 },
          ]}
        >
          {actions.map((act) => (
            <TouchableOpacity
              key={act.id}
              style={[
                styles.actionCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
              activeOpacity={0.72}
              onPress={act.onPress}
            >
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: act.bgTint,
                  },
                ]}
              >
                <Ionicons name={act.icon} size={23} color={act.color} />
              </View>

              <View style={styles.textCol}>
                <View style={styles.titleRow}>
                  <Text style={[styles.actionTitle, { color: colors.textPrimary }]}>
                    {act.title}
                  </Text>
                  {act.badge && (
                    <View
                      style={[
                        styles.badgePill,
                        { backgroundColor: isDark ? 'rgba(105, 168, 214, 0.18)' : '#E0F2FE' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.badgeText,
                          { color: isDark ? '#94C6EB' : '#0284C7' },
                        ]}
                      >
                        {act.badge}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.actionSubtitle, { color: colors.textSecondary }]}>
                  {act.description}
                </Text>
              </View>

              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  navCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleBox: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: FontFamily.bold,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 11.5,
    fontFamily: FontFamily.regular,
    marginTop: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 16,
    gap: 12,
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
  },
  iconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    marginLeft: 14,
    marginRight: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionTitle: {
    fontSize: 15.5,
    fontFamily: FontFamily.bold,
    letterSpacing: -0.2,
  },
  badgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 10.5,
    fontFamily: FontFamily.bold,
    letterSpacing: 0.3,
  },
  actionSubtitle: {
    fontSize: 12.5,
    fontFamily: FontFamily.regular,
    marginTop: 2,
    lineHeight: 17,
  },
});
