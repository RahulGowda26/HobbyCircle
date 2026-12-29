// HomeHappeningAroundYouSection — WHAT'S HAPPENING AROUND YOU (ACTIVITY GRID)
// 2-column visual grid with larger image area, clear title, concise time/location,
// participation state, heart save icon, and clear action button.
// Placed directly below "People You Might Click With" on the Home screen.

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, Spacing, BorderRadius } from '../../../theme';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const HORIZONTAL_PADDING = Spacing[5]; // 20px

export interface AroundYouItem {
  id: string;
  title: string;
  hobbyName: string;
  timeString: string;
  locationAndDistance: string;
  participantCountText: string;
  isGoing?: boolean;
  isRequested?: boolean;
  isDeclined?: boolean;
  rawActivity?: ActivityWithDetails;
}

interface HomeHappeningAroundYouSectionProps {
  title?: string;
  items: AroundYouItem[];
  onPressItem: (item: AroundYouItem) => void;
  onJoinItem?: (item: AroundYouItem) => void;
  onPressSeeAll: () => void;
  onCreateActivity?: () => void;
  joiningId?: string | null;
}

export const HomeHappeningAroundYouSection = React.memo(
  function HomeHappeningAroundYouSection({
    title = 'Activities Around You',
    items,
    onPressItem,
    onJoinItem,
    onPressSeeAll,
    onCreateActivity,
    joiningId,
  }: HomeHappeningAroundYouSectionProps) {
    const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

    const toggleSave = (id: string, e: any) => {
      e.stopPropagation();
      setSavedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    if (!items || items.length === 0) {
      return (
        <View style={styles.container}>
          <View style={styles.headerRow}>
            <View style={styles.titleColumn}>
              <Text style={styles.sectionTitle}>{title}</Text>
              <Text style={styles.sectionSubtitle}>New and upcoming activities near you</Text>
            </View>
            {onCreateActivity && (
              <TouchableOpacity
                onPress={onCreateActivity}
                activeOpacity={0.7}
                style={styles.headerHostBtn}
              >
                <Text style={styles.headerHostBtnText}>+ Host</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.emptyContainer}>
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="compass-outline" size={24} color={Colors.brand.primary} />
              </View>
              <Text style={styles.emptyTitle}>No activities nearby yet</Text>
              <Text style={styles.emptySubtitle}>
                Be the first to host a game, practice session, or hobby meetup in your area.
              </Text>
              <View style={styles.emptyButtonsRow}>
                {onCreateActivity && (
                  <TouchableOpacity
                    style={styles.emptyPrimaryBtn}
                    onPress={onCreateActivity}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="add" size={16} color="#FFFFFF" style={{ marginRight: 4 }} />
                    <Text style={styles.emptyPrimaryBtnText}>Host an Activity</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.emptySecondaryBtn}
                  onPress={onPressSeeAll}
                  activeOpacity={0.7}
                >
                  <Text style={styles.emptySecondaryBtnText}>Explore All</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.container}>
        {/* Section Header */}
        <View style={styles.headerRow}>
          <View style={styles.titleColumn}>
            <Text style={styles.sectionTitle}>{title}</Text>
            <Text style={styles.sectionSubtitle}>New and upcoming activities near you</Text>
          </View>
          <TouchableOpacity
            onPress={onPressSeeAll}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.seeAllText}>See all →</Text>
          </TouchableOpacity>
        </View>

        {/* Horizontal Sliding Activity List */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalScrollList}
        >
          {items.map((item) => {
            const photoUrl = getHobbyImageUrl(item.hobbyName, item.title);
            const isSaved = Boolean(savedIds[item.id]);
            const isBusy = joiningId === item.id;

            return (
              <TouchableOpacity
                key={item.id}
                style={styles.card}
                onPress={() => onPressItem(item)}
                activeOpacity={0.9}
              >
                {/* Large Photography Area */}
                <View style={styles.imageContainer}>
                  <Image source={{ uri: photoUrl }} style={styles.cardImage} />

                  {/* Category Pill */}
                  <View style={styles.categoryPill}>
                    <Text style={styles.categoryPillText} numberOfLines={1}>
                      {item.hobbyName}
                    </Text>
                  </View>

                  {/* Heart / Favorite button */}
                  <TouchableOpacity
                    style={styles.heartButton}
                    onPress={(e) => toggleSave(item.id, e)}
                    activeOpacity={0.8}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name={isSaved ? 'heart' : 'heart-outline'}
                      size={15}
                      color={isSaved ? '#EF4444' : '#FFFFFF'}
                    />
                  </TouchableOpacity>
                </View>

                {/* Card Body */}
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.title}
                  </Text>

                  <View style={styles.metaRow}>
                    <Ionicons name="time-outline" size={12} color="#64748B" />
                    <Text style={styles.cardTime} numberOfLines={1}>
                      {item.timeString}
                    </Text>
                  </View>

                  <View style={styles.metaRow}>
                    <Ionicons name="location-sharp" size={12} color={Colors.brand.primary} />
                    <Text style={styles.locationText} numberOfLines={1}>
                      {item.locationAndDistance}
                    </Text>
                  </View>

                  {/* Participation State */}
                  <View style={styles.participationRow}>
                    <Ionicons name="people-outline" size={12} color="#64748B" />
                    <Text style={styles.participantCountText} numberOfLines={1}>
                      {item.participantCountText}
                    </Text>
                  </View>

                  {/* Clear Action Button */}
                  <TouchableOpacity
                    style={[
                      styles.actionButton,
                      item.isGoing && styles.goingButton,
                      item.isRequested && styles.requestedButton,
                      item.isDeclined && styles.declinedButton,
                    ]}
                    onPress={(e) => {
                      e.stopPropagation();
                      if (onJoinItem && !item.isGoing && !item.isRequested && !item.isDeclined) {
                        onJoinItem(item);
                      } else {
                        onPressItem(item);
                      }
                    }}
                    disabled={item.isGoing || item.isRequested || item.isDeclined || isBusy}
                    activeOpacity={0.85}
                  >
                    <Text
                      style={[
                        styles.actionButtonText,
                        item.isGoing && styles.goingButtonText,
                        item.isRequested && styles.requestedButtonText,
                        item.isDeclined && styles.declinedButtonText,
                      ]}
                    >
                      {isBusy
                        ? '...'
                        : item.isGoing
                        ? "You're going"
                        : item.isRequested
                        ? 'Awaiting approval'
                        : item.isDeclined
                        ? 'Declined'
                        : 'Join'}
                    </Text>
                  </TouchableOpacity>
                </View>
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
    marginTop: Spacing[1],
    marginBottom: Spacing[5],
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: HORIZONTAL_PADDING,
    marginBottom: Spacing[3],
  },
  emptyContainer: {
    paddingHorizontal: HORIZONTAL_PADDING,
  },
  titleColumn: {
    flex: 1,
    marginRight: Spacing[2],
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#94A3B8',
    marginTop: 2,
  },
  seeAllText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#F5F7FA',
  },
  horizontalScrollList: {
    paddingHorizontal: HORIZONTAL_PADDING,
    gap: 12,
    paddingBottom: Spacing[1],
  },
  card: {
    width: 205,
    backgroundColor: '#12141C',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#1E2330',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
  },
  imageContainer: {
    width: '100%',
    height: 118,
    position: 'relative',
    backgroundColor: '#12141C',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  categoryPill: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(32, 33, 36, 0.92)',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  categoryPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 9.5,
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  heartButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBody: {
    padding: 10,
    gap: 3,
  },
  cardTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
    letterSpacing: -0.2,
    lineHeight: 18,
    minHeight: 36,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardTime: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#94A3B8',
    flex: 1,
  },
  locationText: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: '#94A3B8',
    flex: 1,
  },
  participationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  participantCountText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#94A3B8',
  },
  actionButton: {
    width: '100%',
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingVertical: 6.5,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  actionButtonText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#F5F7FA',
  },
  goingButton: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  goingButtonText: {
    color: '#34D399',
  },
  requestedButton: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  requestedButtonText: {
    color: '#FBBF24',
  },
  declinedButton: {
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  declinedButtonText: {
    color: '#94A3B8',
  },
  headerHostBtn: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  headerHostBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#F5F7FA',
  },
  emptyCard: {
    backgroundColor: '#12141C',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1E2330',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 1,
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  emptyButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emptyPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyPrimaryBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#F5F7FA',
  },
  emptySecondaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  emptySecondaryBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#94A3B8',
  },
});
