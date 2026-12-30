import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Platform, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, Spacing } from '../../../theme';
import type { ProfileRow } from '../../../types/database';
import { GlassSurface, useGlassTokens } from '../../../components/ui';
import { ForayEmblem } from '../../../components/brand/HobbyCircleEmblem';

// ─── Types ──────────────────────────────────────────────────────────────────

interface HomeHeaderProps {
  profile: ProfileRow | null;
  unreadCount: number;
  currentCity?: string;
  onPressProfile?: () => void;
  onPressNotifications: () => void;
  onPressSearch?: () => void;
  onPressLocation?: () => void;
  onPressLogo?: () => void;
}

const FORAY_GREEN = '#22C55E';

// ─── Component ───────────────────────────────────────────────────────────────

export const HomeHeader = React.memo(function HomeHeader({
  profile,
  unreadCount,
  currentCity = 'Bengaluru',
  onPressProfile,
  onPressNotifications,
  onPressLocation,
  onPressLogo,
}: HomeHeaderProps) {
  const glass = useGlassTokens();
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width >= 960;
  const avatarUrl = profile?.avatar_url;

  return (
    <View style={[styles.container, isDesktopWeb && styles.containerDesktop]}>
      <View style={styles.topRow}>
        {/* Top Left: logo + location on mobile; sleek greeting + location pill on desktop web */}
        <View style={styles.brandCol}>
          {isDesktopWeb ? (
            <View style={styles.desktopGreetingRow}>
              <Text style={[styles.desktopTitle, { color: glass.textPrimary }]}>
                Home
              </Text>
              <TouchableOpacity
                onPress={onPressLocation}
                disabled={!onPressLocation}
                activeOpacity={0.75}
                style={styles.desktopLocationPill}
                accessibilityRole="button"
                accessibilityLabel={`Current location ${currentCity || 'Bengaluru'}. Tap to change location`}
              >
                <Ionicons name="location-sharp" size={13} color={FORAY_GREEN} />
                <Text
                  style={[styles.locationText, { color: glass.textSecondary }]}
                  numberOfLines={1}
                >
                  {currentCity || 'Bengaluru'}
                </Text>
                <Ionicons name="chevron-down" size={13} color={glass.textMuted} />
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <TouchableOpacity
                onPress={onPressLogo}
                disabled={!onPressLogo}
                activeOpacity={0.78}
                style={styles.brandRow}
                accessibilityRole="button"
                accessibilityLabel="FORAY home"
              >
                <ForayEmblem size={30} style={styles.emblem} />
                <Text style={[styles.wordmark, { color: glass.textPrimary }]} numberOfLines={1}>
                  FORAY<Text style={styles.wordmarkDot}>.</Text>
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={onPressLocation}
                disabled={!onPressLocation}
                activeOpacity={0.75}
                hitSlop={{ top: 6, bottom: 8, left: 4, right: 12 }}
                style={styles.locationRow}
                accessibilityRole="button"
                accessibilityLabel={`Current location ${currentCity || 'Bengaluru'}. Tap to change location`}
              >
                <Ionicons name="location-sharp" size={14} color={FORAY_GREEN} />
                <Text
                  style={[styles.locationText, { color: glass.textSecondary }]}
                  numberOfLines={1}
                >
                  {currentCity || 'Bengaluru'}
                </Text>
                <Ionicons name="chevron-down" size={14} color={glass.textMuted} />
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Top Right: Notification Bell with green unread dot + Circular User Avatar */}
        <View style={styles.rightActions}>
          <View style={styles.bellWrapper}>
            <GlassSurface
              level="control"
              borderRadius={20}
              style={[styles.iconBtn, { backgroundColor: '#080D14' }]}
              onPress={onPressNotifications}
              activeOpacity={0.78}
              accessibilityLabel={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            >
              <View style={styles.iconBtnInner}>
                <Ionicons
                  name="notifications-outline"
                  size={20}
                  color={glass.textPrimary}
                />
              </View>
            </GlassSurface>
            {unreadCount > 0 && <View style={styles.unreadDot} />}
          </View>

          {onPressProfile && (
            <TouchableOpacity
              onPress={onPressProfile}
              activeOpacity={0.82}
              style={[styles.avatarBtn, { borderColor: glass.borderColor.control }]}
              accessibilityRole="button"
              accessibilityLabel="My Profile"
            >
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
              ) : (
                <View style={[styles.avatarFallback, { backgroundColor: '#080D14' }]}>
                  <Ionicons name="person" size={17} color={glass.textPrimary} />
                </View>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
});

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[4],
    paddingTop: Spacing[2],
    paddingBottom: Spacing[2],
  },
  containerDesktop: {
    paddingHorizontal: 0,
    paddingTop: 12,
    paddingBottom: 10,
  },
  desktopGreetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  desktopTitle: {
    fontFamily: FontFamily.extraBold,
    fontSize: 30,
    letterSpacing: -0.8,
  },
  desktopLocationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#111318',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandCol: {
    flex: 1,
    paddingRight: Spacing[3],
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emblem: {
    borderRadius: 8,
  },
  wordmark: {
    fontFamily: FontFamily.extraBold,
    fontSize: 22,
    letterSpacing: 1.8,
    lineHeight: 26,
    fontWeight: '900',
  },
  wordmarkDot: {
    color: FORAY_GREEN,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 5,
    alignSelf: 'flex-start',
  },
  locationText: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    lineHeight: 18,
    maxWidth: 210,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellWrapper: {
    position: 'relative',
    width: 40,
    height: 40,
  },
  iconBtn: {
    width: 40,
    height: 40,
  },
  iconBtnInner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unreadDot: {
    position: 'absolute',
    top: 1,
    right: 1,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: FORAY_GREEN,
    borderWidth: 1.5,
    borderColor: '#000000',
  },
  avatarBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
