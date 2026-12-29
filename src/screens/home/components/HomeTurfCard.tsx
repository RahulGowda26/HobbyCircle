// HomeTurfCard — Photo-led Turf Card for "PLAY NEAR YOU"
// Strong venue image, price, distance, and high-contrast [ Book a Court ] action

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, BorderRadius } from '../../../theme';
import { HomeTheme } from '../theme/homeTheme';
import type { RewardPartner } from '../../../types/rewards';
import { VENUE_IMAGES, getHobbyImageUrl } from '../../../constants/images';

interface HomeTurfCardProps {
  partner: RewardPartner;
  onPressTurf: (partner: RewardPartner) => void;
}

export const HomeTurfCard = React.memo(function HomeTurfCard({
  partner,
  onPressTurf,
}: HomeTurfCardProps) {
  const {
    venue_name,
    address,
    location_city,
    sports,
    photos,
    discount_percent,
  } = partner;

  const photoUrl =
    (photos && photos.length > 0 && photos[0]) ||
    VENUE_IMAGES[venue_name] ||
    getHobbyImageUrl(sports?.[0] || 'Badminton');

  const locationText = address ? `${address}, ${location_city}` : location_city;

  return (
    <View style={styles.card}>
      {/* Strong Venue Photography Banner */}
      <View style={styles.imageContainer}>
        <Image source={{ uri: photoUrl }} style={styles.bannerImage} resizeMode="cover" />

        <View style={styles.badgeRow}>
          <View style={styles.verifiedBadge}>
            <Ionicons name="checkmark-circle" size={12} color={HomeTheme.colors.primary} style={{ marginRight: 4 }} />
            <Text style={styles.verifiedBadgeText}>VERIFIED VENUE</Text>
          </View>

          {discount_percent ? (
            <View style={styles.discountBadge}>
              <Text style={styles.discountBadgeText}>{discount_percent}% OFF</Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Details */}
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.venueName} numberOfLines={1}>
            {venue_name}
          </Text>
          <View style={styles.pricePill}>
            <Text style={styles.pricePillText}>₹500/hr</Text>
          </View>
        </View>

        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={13} color={HomeTheme.colors.textMuted} />
          <Text style={styles.locationText} numberOfLines={1}>
            {locationText}
          </Text>
        </View>

        {/* Action Button */}
        <TouchableOpacity
          style={styles.bookButton}
          onPress={() => onPressTurf(partner)}
          activeOpacity={0.88}
        >
          <Text style={styles.bookButtonText}>Book a Court</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: HomeTheme.colors.card,
    borderRadius: HomeTheme.radius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: HomeTheme.colors.cardBorder,
    marginBottom: Spacing[4],
    ...HomeTheme.shadow.card,
  },
  imageContainer: {
    width: '100%',
    height: 155,
    position: 'relative',
    backgroundColor: HomeTheme.colors.cardBorder,
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  badgeRow: {
    position: 'absolute',
    top: Spacing[3],
    left: Spacing[3],
    right: Spacing[3],
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(32, 33, 36, 0.92)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  verifiedBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  discountBadge: {
    backgroundColor: HomeTheme.colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  discountBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  content: {
    padding: Spacing[4],
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  venueName: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md + 1,
    color: HomeTheme.colors.textPrimary,
    letterSpacing: -0.2,
    flex: 1,
    marginRight: Spacing[2],
  },
  pricePill: {
    backgroundColor: HomeTheme.colors.mintLight,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: BorderRadius.full,
  },
  pricePillText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: HomeTheme.colors.primary,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: Spacing[3.5],
  },
  locationText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: HomeTheme.colors.textMuted,
    flex: 1,
  },
  bookButton: {
    backgroundColor: HomeTheme.colors.primary,
    borderRadius: BorderRadius.full,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
  },
});
