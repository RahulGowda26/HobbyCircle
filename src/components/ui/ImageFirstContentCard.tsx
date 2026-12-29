// src/components/ui/ImageFirstContentCard.tsx
// Global Apple-Inspired Image-First Content Presentation Component
// Compliant with FORAY Global Design System:
// 1. Large, high-quality image with softly rounded corners.
// 2. Title immediately underneath.
// 3. Description underneath the title.
// 4. Relevant metadata.
// 5. Supporting information and actions.
// STRICT RULE: Text sits directly on page background. No background panels behind text,
// no grey containers, no borders around grouping, no enclosing cards.

import React from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeContext';
import { FontFamily, FontSize, Radii, Spacing } from '../../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface ImageFirstContentCardProps {
  /** Image URL or local image source */
  imageUrl?: string | ImageSourcePropType | null;
  /** Fallback image URL when imageUrl is missing */
  fallbackImageUrl?: string;
  /** Aspect ratio of the image (default: 16/9 for standard, 1.35 for carousel, 1.1 for grid) */
  imageAspectRatio?: number;
  /** Explicit image height if preferred over aspect ratio */
  imageHeight?: number;
  /** Softly rounded corner radius for the image (default: 14) */
  imageBorderRadius?: number;

  /** Title displayed directly underneath the image */
  title: string;
  /** Optional subtitle or description directly underneath the title */
  description?: string;

  /** Top-left overlay badge (e.g., date pill, category pill, "NEARBY • 2 KM") */
  topLeftBadge?: {
    text: string;
    icon?: keyof typeof Ionicons.glyphMap;
    color?: string;
    bgColor?: string;
  } | null;

  /** Top-right action button (e.g. bookmark icon) */
  topRightAction?: {
    icon?: keyof typeof Ionicons.glyphMap;
    isActive?: boolean;
    activeColor?: string;
    inactiveColor?: string;
    onPress: (e?: any) => void;
  } | null;

  /** Metadata items (e.g., date, time, location, distance) */
  metadata?: Array<{
    icon: keyof typeof Ionicons.glyphMap;
    text: string;
  }>;

  /** Attendees avatar URLs for social proof */
  attendeeAvatars?: string[];
  /** Supporting text next to avatars (e.g., "5 going • 2 spots left" or "1.4k members") */
  supportingText?: string;

  /** Primary participation/view action */
  action?: {
    label: string;
    icon?: keyof typeof Ionicons.glyphMap;
    variant?: 'primary' | 'secondary' | 'joined' | 'pending';
    disabled?: boolean;
    onPress: (e?: any) => void;
  } | null;

  /** Presentation variant */
  variant?: 'standard' | 'carousel' | 'grid' | 'compact';
  /** Width override (useful for carousel or grid items) */
  width?: number;

  /** Main card onPress handler */
  onPress?: () => void;
  /** Optional style override for outer container */
  style?: StyleProp<ViewStyle>;
  /** Optional title style override */
  titleStyle?: StyleProp<TextStyle>;
}

export const ImageFirstContentCard = React.memo(function ImageFirstContentCard({
  imageUrl,
  fallbackImageUrl = 'https://images.unsplash.com/photo-1517649763962-0c623266ddc0?auto=format&fit=crop&w=800&q=80',
  imageAspectRatio,
  imageHeight,
  imageBorderRadius = 14,
  title,
  description,
  topLeftBadge,
  topRightAction,
  metadata = [],
  attendeeAvatars = [],
  supportingText,
  action,
  variant = 'standard',
  width,
  onPress,
  style,
  titleStyle,
}: ImageFirstContentCardProps) {
  const { colors, isDark } = useAppTheme();

  // Resolve image source
  const source: ImageSourcePropType = React.useMemo(() => {
    if (!imageUrl) {
      return { uri: fallbackImageUrl };
    }
    if (typeof imageUrl === 'string') {
      return { uri: imageUrl };
    }
    return imageUrl;
  }, [imageUrl, fallbackImageUrl]);

  // Compute dimensions by variant
  const cardWidth = React.useMemo(() => {
    if (width) return width;
    if (variant === 'carousel') return Math.round(SCREEN_WIDTH * 0.76);
    if (variant === 'grid') return Math.round((SCREEN_WIDTH - 32 - 12) / 2);
    if (variant === 'compact') return 200;
    return undefined; // Full width in flex container
  }, [width, variant]);

  const resolvedAspectRatio = React.useMemo(() => {
    if (imageHeight) return undefined;
    if (imageAspectRatio) return imageAspectRatio;
    if (variant === 'carousel') return 1.45;
    if (variant === 'grid') return 1.25;
    if (variant === 'compact') return 1.35;
    return 16 / 9; // Standard feed aspect ratio
  }, [imageHeight, imageAspectRatio, variant]);

  // Action button colors
  const actionStyles = React.useMemo(() => {
    if (!action) return null;
    const v = action.variant || 'primary';
    if (v === 'joined') {
      return {
        bg: isDark ? 'rgba(166, 187, 88, 0.18)' : 'rgba(132, 155, 66, 0.15)',
        text: colors.accent,
        border: 'rgba(166, 187, 88, 0.35)',
      };
    }
    if (v === 'pending') {
      return {
        bg: isDark ? 'rgba(245, 158, 11, 0.15)' : 'rgba(245, 158, 11, 0.12)',
        text: colors.amber,
        border: 'rgba(245, 158, 11, 0.3)',
      };
    }
    if (v === 'secondary') {
      return {
        bg: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)',
        text: colors.textPrimary,
        border: colors.borderSubtle,
      };
    }
    // Primary: bright natural olive
    return {
      bg: colors.accent,
      text: isDark ? '#050505' : '#FFFFFF',
      border: 'transparent',
    };
  }, [action, colors, isDark]);

  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.88 : 1}
      onPress={onPress}
      disabled={!onPress}
      style={[
        styles.container,
        cardWidth ? { width: cardWidth } : null,
        style,
      ]}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={title}
    >
      {/* 1. Large, High-Quality Image with Softly Rounded Corners */}
      <View
        style={[
          styles.imageWrapper,
          {
            borderRadius: imageBorderRadius,
            backgroundColor: isDark ? '#141820' : '#E5E7EB',
          },
          imageHeight ? { height: imageHeight } : null,
          resolvedAspectRatio ? { aspectRatio: resolvedAspectRatio } : null,
        ]}
      >
        <Image
          source={source}
          style={[styles.image, { borderRadius: imageBorderRadius }]}
          resizeMode="cover"
        />

        {/* Top-Left Overlay Badge */}
        {topLeftBadge ? (
          <View
            style={[
              styles.topLeftBadge,
              {
                backgroundColor: topLeftBadge.bgColor || 'rgba(0, 0, 0, 0.65)',
              },
            ]}
          >
            {topLeftBadge.icon && (
              <Ionicons
                name={topLeftBadge.icon}
                size={11}
                color={topLeftBadge.color || '#FFFFFF'}
                style={{ marginRight: 3.5 }}
              />
            )}
            <Text
              style={[
                styles.topLeftBadgeText,
                { color: topLeftBadge.color || '#FFFFFF' },
              ]}
              numberOfLines={1}
            >
              {topLeftBadge.text}
            </Text>
          </View>
        ) : null}

        {/* Top-Right Action / Bookmark Button */}
        {topRightAction ? (
          <TouchableOpacity
            style={styles.topRightButton}
            onPress={(e) => {
              e.stopPropagation();
              topRightAction.onPress(e);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            activeOpacity={0.75}
            accessibilityRole="button"
          >
            <Ionicons
              name={topRightAction.icon || (topRightAction.isActive ? 'bookmark' : 'bookmark-outline')}
              size={17}
              color={
                topRightAction.isActive
                  ? (topRightAction.activeColor || colors.accent)
                  : (topRightAction.inactiveColor || '#FFFFFF')
              }
            />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* 2 & 3. Content Area — Text Sits Directly on the Page Canvas */}
      <View style={styles.textContainer}>
        {/* Title Immediately Underneath */}
        <Text
          style={[
            styles.title,
            { color: colors.textPrimary },
            variant === 'grid' && styles.gridTitle,
            titleStyle,
          ]}
          numberOfLines={2}
        >
          {title}
        </Text>

        {/* Description Underneath Title */}
        {description ? (
          <Text
            style={[
              styles.description,
              { color: colors.textSecondary },
              variant === 'grid' && styles.gridDescription,
            ]}
            numberOfLines={2}
          >
            {description}
          </Text>
        ) : null}

        {/* 4. Relevant Metadata (Date, Time, Location) */}
        {metadata.length > 0 ? (
          <View style={styles.metadataList}>
            {metadata.map((item, idx) => (
              <View key={idx} style={styles.metaRow}>
                <Ionicons
                  name={item.icon}
                  size={12}
                  color={colors.textMuted}
                  style={styles.metaIcon}
                />
                <Text
                  style={[styles.metaText, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  {item.text}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* 5. Supporting Information & Actions */}
        {(attendeeAvatars.length > 0 || supportingText || action) ? (
          <View style={styles.footerRow}>
            {/* Social proof: Avatars & Supporting text */}
            <View style={styles.socialProof}>
              {attendeeAvatars.length > 0 ? (
                <View style={styles.avatarStack}>
                  {attendeeAvatars.slice(0, 3).map((avUrl, aIdx) => (
                    <Image
                      key={aIdx}
                      source={{ uri: avUrl }}
                      style={[
                        styles.avatar,
                        {
                          marginLeft: aIdx > 0 ? -7 : 0,
                          borderColor: colors.bg,
                          zIndex: 10 - aIdx,
                        },
                      ]}
                    />
                  ))}
                </View>
              ) : null}

              {supportingText ? (
                <Text
                  style={[styles.supportingText, { color: colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {supportingText}
                </Text>
              ) : null}
            </View>

            {/* Action button */}
            {action ? (
              <TouchableOpacity
                style={[
                  styles.actionButton,
                  actionStyles
                    ? {
                        backgroundColor: actionStyles.bg,
                        borderColor: actionStyles.border,
                        borderWidth: actionStyles.border !== 'transparent' ? 1 : 0,
                      }
                    : null,
                  action.disabled && { opacity: 0.5 },
                ]}
                onPress={(e) => {
                  e.stopPropagation();
                  action.onPress(e);
                }}
                disabled={action.disabled}
                activeOpacity={0.8}
              >
                {action.icon ? (
                  <Ionicons
                    name={action.icon}
                    size={13}
                    color={actionStyles?.text || '#FFFFFF'}
                    style={{ marginRight: 4 }}
                  />
                ) : null}
                <Text
                  style={[
                    styles.actionButtonText,
                    { color: actionStyles?.text || '#FFFFFF' },
                  ]}
                >
                  {action.label}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    // Pure canvas presentation: NO card background, NO outer border, NO shadows
    backgroundColor: 'transparent',
    marginBottom: Spacing[4],
  },
  imageWrapper: {
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  topLeftBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  topLeftBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10.5,
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  topRightButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    // Sits directly on page background underneath the image
    paddingTop: Spacing[2.5],
    paddingHorizontal: Spacing[0.5],
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.2,
  },
  gridTitle: {
    fontSize: 14.5,
    lineHeight: 19,
  },
  description: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  gridDescription: {
    fontSize: 12,
    lineHeight: 16,
  },
  metadataList: {
    marginTop: 6,
    gap: 3,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaIcon: {
    marginRight: 5,
  },
  metaText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 4,
  },
  socialProof: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 6,
  },
  avatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
  },
  supportingText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    flex: 1,
  },
  actionButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    letterSpacing: -0.1,
  },
});
