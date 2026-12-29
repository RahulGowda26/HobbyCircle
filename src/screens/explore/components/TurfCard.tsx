// TurfCard — Curated local turf / sports partner card for Discover
// Clean venue discovery: Photo → Venue → Location → Hours → Sports → Price / Book

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../../theme/ThemeContext';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import { Button } from '../../../components/ui';
import type { RewardPartner } from '../../../types/rewards';

interface TurfCardProps {
  partner: RewardPartner;
  onPress?: (partner: RewardPartner) => void;
}

export const TurfCard = React.memo(function TurfCard({ partner, onPress }: TurfCardProps) {
  const { colors, isDark } = useAppTheme();
  const {
    venue_name,
    business_name,
    address,
    sports,
    photos,
    operating_info,
  } = partner;

  const photoUri =
    photos && photos.length > 0
      ? photos[0]
      : 'https://images.unsplash.com/photo-1526232761682-d26e03ac148e?w=800&auto=format&fit=crop&q=80';

  const startingPrice =
    partner.is_first_party && partner.sports?.includes('Football')
      ? 900
      : partner.is_first_party && partner.sports?.includes('Badminton')
      ? 500
      : 600;

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.92}
      onPress={() => onPress?.(partner)}
      accessibilityRole="button"
      accessibilityLabel={`Venue: ${venue_name}`}
    >
      {/* 1. Large Venue Image Header with Softly Rounded Corners */}
      <View style={[styles.imageWrapper, { backgroundColor: isDark ? '#141820' : '#E5E7EB' }]}>
        <Image
          source={{ uri: photoUri }}
          style={styles.venueImage}
          resizeMode="cover"
        />
        {partner.is_first_party ? (
          <View style={styles.firstPartyBadge}>
            <Ionicons name="shield-checkmark" size={11} color="#FFFFFF" style={{ marginRight: 3 }} />
            <Text style={styles.firstPartyBadgeText}>FORAY ARENA</Text>
          </View>
        ) : partner.verification_status === 'verified' ? (
          <View style={styles.verifiedBadge}>
            <Ionicons name="checkmark-circle" size={11} color="#FFFFFF" style={{ marginRight: 3 }} />
            <Text style={styles.verifiedBadgeText}>VERIFIED</Text>
          </View>
        ) : partner.is_demo ? (
          <View style={styles.demoBadge}>
            <Text style={styles.demoBadgeText}>DEMO VENUE</Text>
          </View>
        ) : null}
      </View>

      {/* 2. Venue Content sitting directly on page canvas */}
      <View style={styles.content}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={[styles.venueName, { color: colors.textPrimary }]} numberOfLines={1}>
              {venue_name}
            </Text>
            {partner.verification_status === 'verified' && (
              <Ionicons name="checkmark-circle" size={15} color={colors.accent} />
            )}
          </View>
        </View>
        {business_name && business_name !== venue_name ? (
          <Text style={[styles.businessName, { color: colors.textSecondary }]} numberOfLines={1}>
            {business_name}
          </Text>
        ) : null}

        {/* Location address */}
        <View style={styles.addressRow}>
          <Ionicons name="location-outline" size={13} color={colors.textMuted} style={styles.addressIcon} />
          <Text style={[styles.addressText, { color: colors.textMuted }]} numberOfLines={1}>
            {address}
          </Text>
        </View>

        {/* Operating hours */}
        {operating_info ? (
          <View style={styles.infoRow}>
            <Ionicons name="time-outline" size={13} color={colors.textMuted} />
            <Text style={[styles.infoText, { color: colors.textMuted }]} numberOfLines={1}>
              {operating_info}
            </Text>
          </View>
        ) : null}

        {/* Sports Chips */}
        {sports && sports.length > 0 && (
          <View style={styles.sportsRow}>
            {sports.map((sport, index) => (
              <View
                key={`${sport}-${index}`}
                style={[
                  styles.sportChip,
                  {
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E5E7EB',
                    borderColor: 'transparent',
                  },
                ]}
              >
                <Text style={[styles.sportChipText, { color: colors.textSecondary }]}>{sport}</Text>
              </View>
            ))}
          </View>
        )}

        {/* 3. Price & Booking Action Row */}
        <View style={styles.bookingActionRow}>
          <View style={styles.priceContainer}>
            <Text style={[styles.priceLabel, { color: colors.textMuted }]}>From</Text>
            <Text style={[styles.priceValue, { color: colors.textPrimary }]}>
              ₹{startingPrice} <Text style={[styles.priceUnit, { color: colors.textMuted }]}>/ hr</Text>
            </Text>
          </View>

          {partner.has_online_booking === false ? (
            <View style={styles.bookingUnavailableBadge}>
              <Ionicons name="calendar-outline" size={13} color={colors.textMuted} />
              <Text style={[styles.bookingUnavailableText, { color: colors.textMuted }]}>Booking unavailable</Text>
            </View>
          ) : (
            <Button
              title="Book Court →"
              variant="primary"
              size="sm"
              onPress={() => onPress?.(partner)}
            />
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'transparent',
    marginBottom: Spacing[4],
  },
  imageWrapper: {
    width: '100%',
    height: 160,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  venueImage: {
    width: '100%',
    height: '100%',
  },
  demoBadge: {
    position: 'absolute',
    top: Spacing[2.5],
    left: Spacing[2.5],
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: Spacing[2],
    paddingVertical: 3,
    borderRadius: Radii.chip,
  },
  demoBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  firstPartyBadge: {
    position: 'absolute',
    top: Spacing[2.5],
    left: Spacing[2.5],
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: Spacing[2],
    paddingVertical: 3,
    borderRadius: Radii.chip,
  },
  firstPartyBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  verifiedBadge: {
    position: 'absolute',
    top: Spacing[2.5],
    left: Spacing[2.5],
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#849B42',
    paddingHorizontal: Spacing[2],
    paddingVertical: 3,
    borderRadius: Radii.chip,
  },
  verifiedBadgeText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  content: {
    paddingTop: Spacing[2.5],
    paddingHorizontal: 2,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 2,
  },
  venueName: {
    fontFamily: FontFamily.bold,
    fontSize: 16.5,
    lineHeight: 22,
    letterSpacing: -0.2,
  },
  businessName: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    marginBottom: 4,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  addressIcon: {
    marginRight: 4,
  },
  addressText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    flex: 1,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  infoText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    flex: 1,
  },
  sportsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 8,
  },
  sportChip: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: Radii.xs,
  },
  sportChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  bookingActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 4,
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  priceLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  priceValue: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
  },
  priceUnit: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  bookingUnavailableBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  bookingUnavailableText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
});
