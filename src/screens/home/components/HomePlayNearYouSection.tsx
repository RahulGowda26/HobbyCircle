// HomePlayNearYouSection — Section 9: Places to Explore / Venues
// Practical local discovery of venues with transparent pricing and booking entry

import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, useAppTheme } from '../../../theme';
import type { RewardPartner } from '../../../types/rewards';
import { getVenueImageUrl } from '../../../constants/images';

export interface HomePlayNearYouSectionProps {
  title?: string;
  turfPartners: RewardPartner[];
  onPressTurf: (partner: RewardPartner) => void;
  onPressSeeAll: () => void;
  onPressMyBookings?: () => void;
}

export const HomePlayNearYouSection = React.memo(
  function HomePlayNearYouSection({
    title = 'Places to Explore',
    turfPartners,
    onPressTurf,
    onPressSeeAll,
    onPressMyBookings,
  }: HomePlayNearYouSectionProps) {
    const { width: windowWidth } = useWindowDimensions();
    const { isDark } = useAppTheme();

    const cardWidth = Math.min(270, Math.max(220, Math.round(windowWidth * 0.68)));

    // Filter out test/demo venues without injecting fabricated data
    const validVenues = useMemo(() => {
      const testKeywords = ['demo', 'test', 'sample', 'fake', 'dummy'];
      return (turfPartners || []).filter((partner) => {
        const vName = (partner.venue_name || '').toLowerCase();
        return !testKeywords.some((kw) => vName.includes(kw));
      });
    }, [turfPartners]);

    if (validVenues.length === 0) {
      return null;
    }

    const cardBg = isDark ? '#1C1F21' : Colors.neutral.white;
    const borderColor = isDark ? '#292D32' : Colors.neutral.gray200;
    const titleColor = isDark ? '#FFFFFF' : Colors.neutral.charcoal;
    const subtitleColor = isDark ? '#9CA3AF' : Colors.neutral.gray500;

    return (
      <View style={styles.container}>
        {/* Simplified, Clean Section Header */}
        <View style={styles.headerContainer}>
          <View style={styles.headerTopRow}>
            <View style={styles.titleColumn}>
              <View style={styles.titleWithIcon}>
                <Ionicons name="location" size={19} color="#38BDF8" />
                <Text style={[styles.sectionTitle, { color: titleColor }]} numberOfLines={1} ellipsizeMode="tail">
                  {title}
                </Text>
              </View>
              <Text style={[styles.sectionSubtitle, { color: subtitleColor }]} numberOfLines={1} ellipsizeMode="tail">
                Venues & turf spaces near you
              </Text>
            </View>
            <View style={styles.headerActions}>
              {onPressMyBookings && (
                <TouchableOpacity
                  onPress={onPressMyBookings}
                  activeOpacity={0.7}
                  style={styles.myBookingsBtn}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Text style={[styles.myBookingsText, { color: subtitleColor }]}>My Bookings</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={onPressSeeAll}
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.seeAllBtn}
              >
                <Text style={styles.seeAllText}>See all</Text>
                <Ionicons name="chevron-forward" size={13} color="#38BDF8" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Horizontal Rail */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {validVenues.map((partner) => {
            const venueName = partner.venue_name || 'FORAY Arena';
            const partnerId = partner.id || venueName;
            const photoUrl =
              (partner.photos && partner.photos.length > 0 && partner.photos[0]) ||
              getVenueImageUrl(venueName);

            const locationText = partner.address
              ? `${partner.address}, ${partner.location_city}`
              : (partner.location_city || 'Bengaluru');
            const priceText = 'From ₹500/hr';

            return (
              <TouchableOpacity
                key={partnerId}
                style={[styles.card, { width: cardWidth, backgroundColor: cardBg, borderColor }]}
                onPress={() => onPressTurf(partner)}
                activeOpacity={0.88}
              >
                {/* 1. Venue Photo with Consistent Proportions */}
                <View style={styles.imageContainer}>
                  <Image source={{ uri: photoUrl }} style={styles.cardImage} />
                </View>

                {/* 2. Venue Details */}
                <View style={styles.cardBody}>
                  <Text style={[styles.venueTitle, { color: titleColor }]} numberOfLines={1}>
                    {venueName}
                  </Text>

                  <View style={styles.locationRow}>
                    <Ionicons name="location-outline" size={13} color="#38BDF8" />
                    <Text style={[styles.locationText, { color: subtitleColor }]} numberOfLines={1}>
                      {locationText}
                    </Text>
                  </View>

                  {/* 3. Price & Clean Sky Blue Booking Action */}
                  <View style={styles.footerRow}>
                    <Text style={[styles.priceText, { color: titleColor }]}>{priceText}</Text>
                    <TouchableOpacity
                      style={styles.bookActionBtn}
                      onPress={() => onPressTurf(partner)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={`Book slot at ${venueName}`}
                    >
                      <Text style={styles.bookActionText}>Book Slot</Text>
                      <Ionicons name="arrow-forward" size={12} color="#38BDF8" />
                    </TouchableOpacity>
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
    marginBottom: Spacing[2],
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  titleColumn: {
    flex: 1,
    paddingRight: Spacing[2],
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.lg,
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    marginTop: 2,
    lineHeight: 18,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[3],
    marginTop: 2,
  },
  myBookingsBtn: {
    paddingVertical: 2,
  },
  myBookingsText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Colors.neutral.gray600,
  },
  seeAllBtn: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: '#38BDF8',
  },
  scrollContent: {
    paddingHorizontal: Spacing[5],
    gap: Spacing[3],
  },
  card: {
    backgroundColor: '#1C1F21',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#292D32',
    overflow: 'hidden',
  },
  imageContainer: {
    width: '100%',
    height: 135,
    backgroundColor: '#14171A',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  cardBody: {
    padding: 13,
  },
  venueTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    lineHeight: 20,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 10,
  },
  locationText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#9CA3AF',
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  priceText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  bookActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.32)',
    paddingHorizontal: 11,
    paddingVertical: 5.5,
    borderRadius: 14,
  },
  bookActionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
    color: '#38BDF8',
  },
  categoryTabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  categoryTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#16191D',
    borderWidth: 1,
    borderColor: '#292D32',
  },
  categoryTabActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderColor: 'rgba(56, 189, 248, 0.45)',
  },
  categoryTabText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#9CA3AF',
  },
  categoryTabTextActive: {
    color: '#38BDF8',
    fontFamily: FontFamily.semiBold,
  },
  hangoutEmptyContainer: {
    paddingHorizontal: Spacing[5],
  },
  hangoutEmptyCard: {
    backgroundColor: '#16191D',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#292D32',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hangoutIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  hangoutEmptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#FFFFFF',
    marginBottom: 6,
    textAlign: 'center',
  },
  hangoutEmptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
    maxWidth: 280,
  },
  hangoutSwitchBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  hangoutSwitchText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
    color: '#38BDF8',
  },
});
