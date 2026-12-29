// HomeLookingForPlayersSection — Section 12: LOOKING FOR PLAYERS
// Highlights real activities where players are actively needed right now.
// Only renders when real activities have open spots (players needed).

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

export interface LookingForPlayerItem {
  id: string;
  title: string;
  hobbyName: string;
  timeString: string;
  neededCount: number;
  isGoing: boolean;
  isRequested: boolean;
  rawActivity: ActivityWithDetails;
}

interface HomeLookingForPlayersSectionProps {
  items: LookingForPlayerItem[];
  onPressItem: (item: LookingForPlayerItem) => void;
  onJoinItem: (item: LookingForPlayerItem) => void;
  onPressSeeAll?: () => void;
  joiningId?: string | null;
}

export const HomeLookingForPlayersSection = React.memo(
  function HomeLookingForPlayersSection({
    items,
    onPressItem,
    onJoinItem,
    onPressSeeAll,
    joiningId,
  }: HomeLookingForPlayersSectionProps) {
    if (!items || items.length === 0) return null;

    return (
      <View style={styles.container}>
        {/* Section Header */}
        <View style={styles.headerRow}>
          <View>
            <View style={styles.badgeRow}>
              <View style={styles.pulseDot} />
              <Text style={styles.sectionBadge}>LOOKING FOR PLAYERS</Text>
            </View>
            <Text style={styles.sectionSubtitle}>
              Join games that need players today
            </Text>
          </View>
          {onPressSeeAll && (
            <TouchableOpacity onPress={onPressSeeAll} activeOpacity={0.7}>
              <Text style={styles.seeAllText}>See all →</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Horizontal Rail */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {items.map((item) => {
            const photoUrl = getHobbyImageUrl(item.hobbyName);
            const isJoining = joiningId === item.id;
            const neededLabel = `${item.neededCount} ${
              item.neededCount === 1 ? 'player' : 'players'
            } needed`;

            return (
              <TouchableOpacity
                key={item.id}
                style={styles.card}
                onPress={() => onPressItem(item)}
                activeOpacity={0.88}
              >
                <Image source={{ uri: photoUrl }} style={styles.cardImage} />

                <View style={styles.infoCol}>
                  <Text style={styles.hobbyTag}>{item.hobbyName}</Text>
                  <Text style={styles.activityTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.neededText}>{neededLabel}</Text>
                  <Text style={styles.timeText} numberOfLines={1}>
                    {item.timeString}
                  </Text>
                </View>

                <TouchableOpacity
                  style={[
                    styles.joinButton,
                    item.isGoing && styles.goingButton,
                    item.isRequested && styles.requestedButton,
                  ]}
                  onPress={() => onJoinItem(item)}
                  disabled={isJoining || item.isGoing || item.isRequested}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.joinButtonText,
                      (item.isGoing || item.isRequested) &&
                        styles.mutedJoinText,
                    ]}
                  >
                    {isJoining
                      ? '...'
                      : item.isGoing
                      ? 'Joined ✓'
                      : item.isRequested
                      ? 'Sent'
                      : 'Join'}
                  </Text>
                </TouchableOpacity>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing[4],
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[2.5],
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: HomeTheme.colors.primary,
  },
  sectionBadge: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: HomeTheme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: HomeTheme.colors.textSecondary,
    marginTop: 1,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: HomeTheme.colors.primary,
  },
  scrollContent: {
    paddingHorizontal: Spacing[4],
    gap: 10,
  },
  card: {
    width: 250,
    backgroundColor: '#12141C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E2330',
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  cardImage: {
    width: 58,
    height: 58,
    borderRadius: 10,
    backgroundColor: '#12141C',
    marginRight: 10,
  },
  infoCol: {
    flex: 1,
    marginRight: 8,
    gap: 1.5,
  },
  hobbyTag: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10.5,
    color: '#94A3B8',
  },
  activityTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: HomeTheme.colors.textPrimary,
    letterSpacing: -0.2,
  },
  neededText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#FBBF24',
  },
  timeText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: HomeTheme.colors.textMuted,
  },
  joinButton: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  goingButton: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  requestedButton: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  joinButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: '#F5F7FA',
  },
  mutedJoinText: {
    color: '#94A3B8',
  },
});
