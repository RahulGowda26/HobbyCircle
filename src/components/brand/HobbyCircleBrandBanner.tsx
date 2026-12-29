// HobbyCircleBrandBanner — High-impact community banner based on official visual identity
// Features rich forest green card, photography overlay, HobbyCircle branding, and "Same Hobbies Brighter Days"

import React from 'react';
import { View, Text, StyleSheet, ImageBackground, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, BorderRadius, Shadows } from '../../theme';

interface HobbyCircleBrandBannerProps {
  onPress?: () => void;
}

export function HobbyCircleBrandBanner({ onPress }: HobbyCircleBrandBannerProps) {
  return (
    <TouchableOpacity
      style={styles.cardContainer}
      activeOpacity={0.92}
      onPress={onPress}
    >
      <ImageBackground
        source={{
          uri: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1200&q=80',
        }}
        style={styles.backgroundImage}
        imageStyle={styles.imageStyle}
      >
        <View style={styles.darkOverlay}>
          {/* Left Column: Branding, Tagline, Feature Pills */}
          <View style={styles.leftCol}>
            {/* Wordmark */}
            <View style={styles.logoRow}>
              <Text style={styles.logoTextHobby}>Hobby</Text>
              <Text style={styles.logoTextCircle}>Circle</Text>
            </View>

            {/* Tagline */}
            <Text style={styles.tagline}>
              FIND PEOPLE • SHARE HOBBIES • MAKE IT HAPPEN
            </Text>

            {/* Feature Pills */}
            <View style={styles.pillsRow}>
              <View style={styles.featurePill}>
                <Ionicons name="people-outline" size={13} color={Colors.neutral.white} />
                <Text style={styles.featurePillText}>PEOPLE</Text>
              </View>

              <View style={styles.featurePill}>
                <Ionicons name="fitness-outline" size={13} color={Colors.neutral.white} />
                <Text style={styles.featurePillText}>ACTIVITIES</Text>
              </View>

              <View style={styles.featurePill}>
                <Ionicons name="sparkles-outline" size={13} color={Colors.neutral.white} />
                <Text style={styles.featurePillText}>STORIES</Text>
              </View>
            </View>
          </View>

          {/* Right Column: Slogan */}
          <View style={styles.rightCol}>
            <Text style={styles.sloganText}>MORE</Text>
            <Text style={styles.sloganText}>HOBBIES</Text>
            <Text style={styles.sloganText}>HAPPIER</Text>
            <Text style={styles.sloganText}>PEOPLE</Text>
            <View style={styles.sloganUnderline} />
          </View>
        </View>
      </ImageBackground>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#111923',
    marginHorizontal: Spacing[5],
    marginBottom: Spacing[2],
    borderWidth: 1,
    borderColor: '#303A49',
    ...Shadows.md,
  },
  backgroundImage: {
    width: '100%',
    minHeight: 140,
    justifyContent: 'center',
  },
  imageStyle: {
    borderRadius: 22,
    opacity: 0.38,
    resizeMode: 'cover',
  },
  darkOverlay: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[4],
    backgroundColor: 'rgba(17, 25, 35, 0.90)',
  },
  leftCol: {
    flex: 1,
    paddingRight: Spacing[2],
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoTextHobby: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    color: Colors.neutral.white,
    letterSpacing: -0.5,
  },
  logoTextCircle: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    color: '#0D9488',
    letterSpacing: -0.5,
  },
  tagline: {
    fontFamily: FontFamily.medium,
    fontSize: 9,
    color: 'rgba(255, 255, 255, 0.85)',
    letterSpacing: 1.2,
    marginTop: 4,
    marginBottom: Spacing[3],
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  featurePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  featurePillText: {
    fontFamily: FontFamily.bold,
    fontSize: 9,
    color: Colors.neutral.white,
    letterSpacing: 0.6,
  },
  rightCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingLeft: Spacing[2],
  },
  sloganText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: Colors.neutral.white,
    letterSpacing: 1.1,
    lineHeight: 15,
  },
  sloganUnderline: {
    width: 38,
    height: 3,
    backgroundColor: '#0D9488',
    borderRadius: 2,
    marginTop: 4,
  },
});
