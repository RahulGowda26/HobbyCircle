// HomeQuickPicksSection — Section 5: QUICK PICKS
// Intentional horizontal snap rail with consistent card width (~2.2 cards visible).
// Format: Photography + Activity Title + Time + Distance & capacity + [Join] button

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const HORIZONTAL_PADDING = Spacing[4]; // 16
const GAP = 10;
// Fixed card width designed for ~2.2 cards visible across standard mobile screens
export const QUICK_PICK_CARD_WIDTH = Math.min(
  175,
  Math.max(148, Math.round((SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - GAP) / 2.2))
);

export interface QuickPickItem {
  id: string;
  title: string;
  hobbyName: string;
  timeString: string;
  distanceAndSpots: string;
  isGoing: boolean;
  isRequested: boolean;
  rawActivity?: ActivityWithDetails;
}

interface HomeQuickPicksSectionProps {
  items: QuickPickItem[];
  onPressItem: (item: QuickPickItem) => void;
  onJoinItem: (item: QuickPickItem) => void;
  onPressSeeAll: () => void;
  joiningId?: string | null;
}

export const HomeQuickPicksSection = React.memo(function HomeQuickPicksSection({
  items,
  onPressItem,
  onJoinItem,
  onPressSeeAll,
  joiningId,
}: HomeQuickPicksSectionProps) {
  if (items.length === 0) return null;

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.sectionTitle}>Quick Picks</Text>
          <Text style={styles.sectionSubtitle}>Activities popular near you</Text>
        </View>
        <TouchableOpacity onPress={onPressSeeAll} activeOpacity={0.7}>
          <Text style={styles.seeAllText}>See all →</Text>
        </TouchableOpacity>
      </View>

      {/* Intentional Horizontal Snap Rail */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={QUICK_PICK_CARD_WIDTH + GAP}
        snapToAlignment="start"
        decelerationRate="fast"
        contentContainerStyle={styles.scrollContent}
      >
        {items.map((item) => {
          const photoUrl = getHobbyImageUrl(item.hobbyName);
          const isBusy = joiningId === item.id;

          return (
            <TouchableOpacity
              key={item.id}
              style={styles.card}
              onPress={() => onPressItem(item)}
              activeOpacity={0.88}
            >
              {/* Image banner */}
              <View style={styles.imageContainer}>
                <Image source={{ uri: photoUrl }} style={styles.cardImage} />
                <View style={styles.categoryPill}>
                  <Text style={styles.categoryPillText} numberOfLines={1}>
                    {item.hobbyName}
                  </Text>
                </View>
              </View>

              {/* Card Body */}
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.title}
                </Text>

                <Text style={styles.cardTime} numberOfLines={1}>
                  {item.timeString}
                </Text>

                <View style={styles.metaRow}>
                  <Ionicons name="location-sharp" size={11} color={HomeTheme.colors.primary} />
                  <Text style={styles.cardMeta} numberOfLines={1}>
                    {item.distanceAndSpots}
                  </Text>
                </View>

                {/* Join / Status Button */}
                <TouchableOpacity
                  style={[
                    styles.joinButton,
                    item.isGoing && styles.goingButton,
                    item.isRequested && styles.requestedButton,
                  ]}
                  onPress={(e) => {
                    e.stopPropagation();
                    onJoinItem(item);
                  }}
                  disabled={item.isGoing || item.isRequested || isBusy}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.joinButtonText,
                      item.isGoing && styles.goingButtonText,
                      item.isRequested && styles.requestedButtonText,
                    ]}
                  >
                    {isBusy ? '...' : item.isGoing ? 'Going ✓' : item.isRequested ? 'Requested' : 'Join'}
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing[4],
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: HORIZONTAL_PADDING,
    marginBottom: Spacing[2.5],
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: HomeTheme.colors.textPrimary,
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: HomeTheme.colors.textMuted,
    marginTop: 1,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: HomeTheme.colors.primary,
    marginTop: 2,
  },
  scrollContent: {
    paddingHorizontal: HORIZONTAL_PADDING,
    gap: GAP,
  },
  card: {
    width: QUICK_PICK_CARD_WIDTH,
    backgroundColor: HomeTheme.colors.card,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: HomeTheme.colors.cardBorder,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  imageContainer: {
    width: '100%',
    height: 98,
    backgroundColor: '#1E2330',
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  categoryPill: {
    position: 'absolute',
    top: 7,
    left: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  categoryPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 9.5,
    color: HomeTheme.colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  cardContent: {
    padding: 9,
    gap: 3,
  },
  cardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: HomeTheme.colors.textPrimary,
    letterSpacing: -0.2,
  },
  cardTime: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: HomeTheme.colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  cardMeta: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: HomeTheme.colors.textMuted,
    flex: 1,
  },
  joinButton: {
    width: '100%',
    backgroundColor: HomeTheme.colors.primary,
    paddingVertical: 5.5,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  joinButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  goingButton: {
    backgroundColor: '#EDF7EE',
    borderWidth: 1,
    borderColor: '#C6E7CB',
  },
  goingButtonText: {
    color: HomeTheme.colors.primary,
  },
  requestedButton: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  requestedButtonText: {
    color: '#B45309',
  },
});
