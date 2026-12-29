// HomeCustomBannerSection — Remotely configurable promotional banner
// Rendered dynamically when administrators configure a custom banner section via FORAY Control.

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import type { AppSectionConfig } from '../../../services/remote-config.service';

interface HomeCustomBannerSectionProps {
  section: AppSectionConfig;
  onPressAction?: (actionUrl?: string) => void;
}

export const HomeCustomBannerSection: React.FC<HomeCustomBannerSectionProps> = ({
  section,
  onPressAction,
}) => {
  const config = section.config || {};
  const title = section.title || config.title || 'Special Announcement';
  const subtitle = section.subtitle || config.subtitle;
  const imageUrl = config.image_url;
  const actionLabel = config.action_label || 'Learn More';
  const actionUrl = config.action_url;
  const bgColor = config.background_color || '#1A222D';

  const handlePress = () => {
    if (onPressAction) {
      onPressAction(actionUrl);
    } else if (actionUrl) {
      Linking.openURL(actionUrl).catch((err) =>
        console.warn('[HomeCustomBanner] Failed to open URL:', err)
      );
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={handlePress}
        style={[styles.card, { backgroundColor: bgColor }]}
      >
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.bannerImage} resizeMode="cover" />
        ) : null}

        <View style={styles.content}>
          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <Ionicons name="sparkles" size={12} color="#D7A75C" />
              <Text style={styles.badgeText}>FEATURED</Text>
            </View>
          </View>

          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

          <View style={styles.actionRow}>
            <Text style={styles.actionText}>{actionLabel}</Text>
            <Ionicons name="arrow-forward" size={14} color="#D7A75C" />
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing[4],
    marginBottom: Spacing[4],
  },
  card: {
    borderRadius: Radii.card || 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#25313D',
  },
  bannerImage: {
    width: '100%',
    height: 120,
  },
  content: {
    padding: Spacing[4],
  },
  badgeRow: {
    flexDirection: 'row',
    marginBottom: Spacing[2],
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(215, 167, 92, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#D7A75C',
    letterSpacing: 0.5,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: Colors.neutral.gray400,
    lineHeight: 18,
    marginBottom: Spacing[3],
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#D7A75C',
  },
});

