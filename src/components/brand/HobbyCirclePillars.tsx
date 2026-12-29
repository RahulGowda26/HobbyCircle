// HobbyCirclePillars — Play • Explore • Belong • Infinity brand showcase reproducing Image 3
// Features realistic vertical photography cards with colored accent bars, infinity community card, and tagline

import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, BorderRadius, Shadows } from '../../theme';

interface HobbyCirclePillarsProps {
  onSelectPillar?: (pillar: 'play' | 'explore' | 'belong') => void;
}

export function HobbyCirclePillars({ onSelectPillar }: HobbyCirclePillarsProps) {
  return (
    <View style={styles.container}>
      {/* 4 Cards Row */}
      <View style={styles.cardsRow}>
        {/* 1. Play (Tennis) */}
        <TouchableOpacity
          style={styles.photoCard}
          activeOpacity={0.88}
          onPress={() => onSelectPillar?.('play')}
        >
          <Image
            source={{
              uri: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=500&q=80',
            }}
            style={styles.cardImage}
          />
          <View style={styles.cardOverlay}>
            <Text style={styles.pillarTitle}>Play</Text>
            <View style={[styles.pillarBar, { backgroundColor: '#16A34A' }]} />
          </View>
        </TouchableOpacity>

        {/* 2. Explore (Hiker) */}
        <TouchableOpacity
          style={styles.photoCard}
          activeOpacity={0.88}
          onPress={() => onSelectPillar?.('explore')}
        >
          <Image
            source={{
              uri: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=500&q=80',
            }}
            style={styles.cardImage}
          />
          <View style={styles.cardOverlay}>
            <Text style={styles.pillarTitle}>Explore</Text>
            <View style={[styles.pillarBar, { backgroundColor: '#22C55E' }]} />
          </View>
        </TouchableOpacity>

        {/* 3. Belong (Sunset friends) */}
        <TouchableOpacity
          style={styles.photoCard}
          activeOpacity={0.88}
          onPress={() => onSelectPillar?.('belong')}
        >
          <Image
            source={{
              uri: 'https://images.unsplash.com/photo-1501555088652-021faa106b9b?auto=format&fit=crop&w=500&q=80',
            }}
            style={styles.cardImage}
          />
          <View style={styles.cardOverlay}>
            <Text style={styles.pillarTitle}>Belong</Text>
            <View style={[styles.pillarBar, { backgroundColor: '#EAB308' }]} />
          </View>
        </TouchableOpacity>

        {/* 4. Brand Infinity Card */}
        <View style={styles.brandInfinityCard}>
          {/* Green infinity symbol */}
          <View style={styles.infinityIconContainer}>
            <Ionicons name="infinite" size={26} color="#16A34A" />
          </View>

          <View style={styles.actionWords}>
            <Text style={styles.actionWord}>Meet</Text>
            <Text style={styles.actionWord}>Play</Text>
            <Text style={styles.actionWord}>Explore</Text>
            <Text style={styles.actionWord}>Connect</Text>
            <Text style={styles.actionWord}>Grow</Text>
            <View style={styles.actionUnderline} />
          </View>

          <View style={styles.miniLogo}>
            <Text style={styles.miniHobby}>Hobby</Text>
            <Text style={styles.miniCircle}>Circle</Text>
          </View>
        </View>
      </View>

      {/* Footer Tagline with Line */}
      <View style={styles.footerRow}>
        <Text style={styles.footerText}>A MORE ACTIVE, CONNECTED WORLD</Text>
        <View style={styles.footerLine} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: Spacing[5],
    marginBottom: Spacing[5],
  },
  cardsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: Spacing[3],
  },
  photoCard: {
    flex: 1,
    height: 140,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: Colors.neutral.gray100,
    ...Shadows.sm,
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  cardOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: Spacing[2.5],
  },
  pillarTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xs,
    color: Colors.neutral.white,
    letterSpacing: 0.2,
  },
  pillarBar: {
    width: 22,
    height: 3,
    borderRadius: 2,
    marginTop: 4,
  },
  brandInfinityCard: {
    flex: 1.1,
    height: 140,
    borderRadius: 18,
    backgroundColor: Colors.neutral.white,
    padding: Spacing[2],
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    ...Shadows.sm,
  },
  infinityIconContainer: {
    width: 34,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionWords: {
    alignItems: 'center',
  },
  actionWord: {
    fontFamily: FontFamily.medium,
    fontSize: 8,
    color: Colors.neutral.charcoal,
    lineHeight: 11,
  },
  actionUnderline: {
    width: 16,
    height: 2,
    backgroundColor: '#16A34A',
    borderRadius: 1,
    marginTop: 2,
  },
  miniLogo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniHobby: {
    fontFamily: FontFamily.bold,
    fontSize: 9,
    color: '#0F172A',
  },
  miniCircle: {
    fontFamily: FontFamily.bold,
    fontSize: 9,
    color: '#16A34A',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[2],
    paddingHorizontal: 2,
  },
  footerText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 8.5,
    color: Colors.neutral.gray400,
    letterSpacing: 1.4,
  },
  footerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.neutral.gray200,
  },
});
