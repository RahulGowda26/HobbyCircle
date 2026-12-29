// ForayLogo / HobbimateLogo — Official brand logo component
// Renders the official FORAY glowing emblem and FORAY wordmark

import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize } from '../../theme';
import { HomeTheme } from '../../screens/home/theme/homeTheme';

const LOGO_SOURCE = require('../../assets/images/foray_emblem.png');

interface HobbimateLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  subtitle?: string;
  onPressLocation?: () => void;
  onPressLogo?: () => void;
  textColor?: string;
}

export function HobbimateLogo({
  size = 'md',
  showSubtitle = false,
  subtitle = 'Bengaluru',
  onPressLocation,
  onPressLogo,
}: HobbimateLogoProps) {
  const logoDimensions =
    size === 'sm'
      ? { width: 125, height: 25 }
      : size === 'lg'
      ? { width: 175, height: 35 }
      : { width: 152, height: 30 };

  // Display 'Bengaluru' if subtitle has Yelahanka or Bengaluru
  const displayCity = subtitle.includes('Bengaluru') ? 'Bengaluru' : subtitle;

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.logoTouch}
        onPress={onPressLogo}
        disabled={!onPressLogo}
        activeOpacity={0.8}
      >
        <View style={styles.brandRow}>
          <Image
            source={LOGO_SOURCE}
            style={[styles.emblemImage, { width: logoDimensions.height + 6, height: logoDimensions.height + 6 }]}
            resizeMode="contain"
          />
          <Text style={[styles.brandText, { fontSize: logoDimensions.height * 0.72 }]}>
            FORAY
            <Text style={styles.brandDot}>.</Text>
          </Text>
        </View>
      </TouchableOpacity>

      {showSubtitle && (
        <TouchableOpacity
          style={styles.subtitleRow}
          onPress={onPressLocation}
          activeOpacity={0.7}
          disabled={!onPressLocation}
        >
          <Ionicons name="location-sharp" size={13} color="#10B981" />
          <Text style={styles.subtitleText} numberOfLines={1}>
            {displayCity}
          </Text>
          <Ionicons name="chevron-down" size={12} color={HomeTheme.colors.textSecondary} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  logoTouch: {
    paddingVertical: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emblemImage: {
    borderRadius: 8,
  },
  brandText: {
    fontFamily: FontFamily.extraBold,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 2,
  },
  brandDot: {
    color: '#10B981',
    fontWeight: '900',
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
    paddingVertical: 1,
  },
  subtitleText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: HomeTheme.colors.textSecondary,
    letterSpacing: -0.1,
  },
});

export const ForayLogo = HobbimateLogo;

