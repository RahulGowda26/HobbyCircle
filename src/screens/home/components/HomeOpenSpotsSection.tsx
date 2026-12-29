// HomeOpenSpotsSection — Section 8: Open Spots
// Shows real activities where space is available, prioritizing spots, timing, and immediate join

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import { SectionHeader, Button } from '../../../components/ui';
import type { ActivityWithDetails } from '../../../types/database';
import { getHobbyImageUrl } from '../../../constants/images';

export interface OpenSpotItem {
  id: string;
  title: string;
  hobbyName: string;
  timeString: string;
  locationName: string;
  spotsLeft: number;
  distanceKm?: number | null;
  isGoing: boolean;
  isRequested: boolean;
  rawActivity: ActivityWithDetails;
}

interface HomeOpenSpotsSectionProps {
  items: OpenSpotItem[];
  onPressItem: (item: OpenSpotItem) => void;
  onJoinItem: (item: OpenSpotItem) => void;
  onPressSeeAll: () => void;
  joiningId?: string | null;
}

export const HomeOpenSpotsSection = React.memo(
  function HomeOpenSpotsSection({
    items,
    onPressItem,
    onJoinItem,
    onPressSeeAll,
    joiningId,
  }: HomeOpenSpotsSectionProps) {
    if (!items || items.length === 0) return null;

    return (
      <View style={styles.container}>
        {/* Section Header */}
        <View style={styles.headerContainer}>
          <SectionHeader
            title="Open Spots"
            subtitle="Activities that still need players"
            actionText="See all →"
            onAction={onPressSeeAll}
          />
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
            const spotLabel = `${item.spotsLeft} ${item.spotsLeft === 1 ? 'spot' : 'spots'} left`;

            return (
              <TouchableOpacity
                key={item.id}
                style={styles.card}
                onPress={() => onPressItem(item)}
                activeOpacity={0.88}
              >
                {/* 1. Image & Spot Badge */}
                <View style={styles.imageContainer}>
                  <Image source={{ uri: photoUrl }} style={styles.cardImage} />
                  <View style={styles.spotBadge}>
                    <Text style={styles.spotBadgeText}>{spotLabel}</Text>
                  </View>
                </View>

                {/* 2. Content */}
                <View style={styles.cardBody}>
                  <Text style={styles.activityTitle} numberOfLines={1}>
                    {item.title}
                  </Text>

                  <Text style={styles.whenText} numberOfLines={1}>
                    {item.timeString}
                  </Text>

                  <Text style={styles.whereText} numberOfLines={1}>
                    {item.locationName}
                    {item.distanceKm != null ? ` · ${item.distanceKm} km` : ''}
                  </Text>

                  {/* 3. Join Action */}
                  <View style={styles.actionWrapper}>
                    <Button
                      title={
                        item.isGoing
                          ? 'Going ✓'
                          : item.isRequested
                          ? 'Requested'
                          : 'Join →'
                      }
                      variant={item.isGoing || item.isRequested ? 'secondary' : 'primary'}
                      size="sm"
                      disabled={isJoining || item.isGoing || item.isRequested}
                      isLoading={isJoining}
                      onPress={() => onJoinItem(item)}
                    />
                  </View>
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
    marginBottom: Spacing[5],
  },
  headerContainer: {
    paddingHorizontal: Spacing[5],
  },
  scrollContent: {
    paddingHorizontal: Spacing[5],
    gap: Spacing[3],
  },
  card: {
    width: 210,
    backgroundColor: Colors.neutral.white,
    borderRadius: Radii.card, // 12px
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  imageContainer: {
    width: '100%',
    height: 105,
    backgroundColor: Colors.neutral.gray100,
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  spotBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: Colors.brand.green,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radii.xs,
  },
  spotBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: Colors.neutral.white,
  },
  cardBody: {
    padding: Spacing[3], // 12px
  },
  activityTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    lineHeight: 20,
    color: Colors.neutral.charcoal,
    marginBottom: 2,
  },
  whenText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.metadata, // 12-13px
    color: Colors.neutral.charcoal,
    marginBottom: 2,
  },
  whereText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.metadata,
    color: Colors.neutral.gray500,
    marginBottom: Spacing[2.5],
  },
  actionWrapper: {
    marginTop: 2,
  },
});
