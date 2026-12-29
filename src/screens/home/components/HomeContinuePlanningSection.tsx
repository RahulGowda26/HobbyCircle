// HomeContinuePlanningSection — Section 13: CONTINUE PLANNING (CONDITIONAL)
// Only rendered when the user has an unfinished action:
// - A pending join request awaiting host approval
// - Active unread messages in an activity group
// - Host has players waiting for review

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';

export type PlanningType = 'pending_approval' | 'unread_chat' | 'host_review';

export interface PlanningItem {
  type: PlanningType;
  title: string;
  subtitle: string;
  buttonText: string;
  activityId?: string;
  connectionId?: string;
}

interface HomeContinuePlanningSectionProps {
  item: PlanningItem | null;
  onPressItem: (item: PlanningItem) => void;
}

export const HomeContinuePlanningSection = React.memo(
  function HomeContinuePlanningSection({
    item,
    onPressItem,
  }: HomeContinuePlanningSectionProps) {
    if (!item) return null;

    const iconName =
      item.type === 'unread_chat'
        ? 'chatbubble-ellipses'
        : item.type === 'host_review'
        ? 'people'
        : 'time';

    return (
      <View style={styles.container}>
        <View style={styles.card}>
          {/* Header Row */}
          <View style={styles.topRow}>
            <View style={styles.badgeWrapper}>
              <View style={styles.dot} />
              <Text style={styles.badgeText}>CONTINUE PLANNING</Text>
            </View>
          </View>

          {/* Body Row */}
          <TouchableOpacity
            style={styles.contentRow}
            onPress={() => onPressItem(item)}
            activeOpacity={0.88}
          >
            <View style={styles.iconCircle}>
              <Ionicons name={iconName} size={17} color={HomeTheme.colors.primary} />
            </View>

            <View style={styles.infoCol}>
              <Text style={styles.itemTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.itemSubtitle} numberOfLines={2}>
                {item.subtitle}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => onPressItem(item)}
              activeOpacity={0.8}
            >
              <Text style={styles.actionButtonText}>{item.buttonText}</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[4],
  },
  card: {
    backgroundColor: '#F0FDF4',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  badgeWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: HomeTheme.colors.primary,
  },
  badgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10.5,
    color: HomeTheme.colors.primary,
    letterSpacing: 0.7,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  infoCol: {
    flex: 1,
    marginRight: 8,
  },
  itemTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  itemSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 1,
  },
  actionButton: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  actionButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: '#F5F7FA',
  },
});
