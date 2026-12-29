import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
  type ImageSourcePropType,
} from 'react-native';
import { Colors, FontFamily, Radii } from '../../theme';

export type AvatarSize = 24 | 32 | 40 | 56 | 72 | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number;

export interface AvatarProps {
  source?: ImageSourcePropType | { uri: string } | null;
  name?: string;
  size?: AvatarSize;
  onPress?: () => void;
  bordered?: boolean;
  borderColor?: string;
  style?: StyleProp<ViewStyle>;
}

const SIZE_MAP: Record<string, number> = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 56,
  xl: 72,
};

function resolveSize(size: AvatarSize): number {
  if (typeof size === 'number') return size;
  return SIZE_MAP[size] ?? 40;
}

function getInitials(name?: string): string {
  if (!name || !name.trim()) return '';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({
  source,
  name,
  size = 40,
  onPress,
  bordered = false,
  borderColor = Colors.neutral.gray200,
  style,
}: AvatarProps) {
  const [hasError, setHasError] = useState(false);
  const pixelSize = resolveSize(size);
  const initials = getInitials(name);
  const fontSize = Math.round(pixelSize * 0.4);

  // Normalize source if string was passed
  const normalizedSource: ImageSourcePropType | null =
    typeof source === 'string'
      ? { uri: source }
      : source ?? null;

  // Extract uri for cache / error reset dependency
  const sourceUri =
    normalizedSource &&
    typeof normalizedSource === 'object' &&
    'uri' in normalizedSource &&
    typeof normalizedSource.uri === 'string'
      ? normalizedSource.uri
      : typeof normalizedSource === 'number'
      ? String(normalizedSource)
      : null;

  // Reset error state whenever source changes (e.g. user updates their avatar)
  React.useEffect(() => {
    setHasError(false);
  }, [sourceUri]);

  const containerStyle = [
    styles.base,
    {
      width: pixelSize,
      height: pixelSize,
      borderRadius: Radii.full,
    },
    bordered && {
      borderWidth: 1.5,
      borderColor,
    },
    style,
  ];

  const hasValidImage =
    Boolean(normalizedSource) &&
    (typeof normalizedSource === 'number' || (Boolean(sourceUri) && sourceUri!.trim().length > 0));

  const content = hasValidImage && !hasError && normalizedSource ? (
    <Image
      source={normalizedSource}
      onError={() => setHasError(true)}
      style={{
        width: pixelSize,
        height: pixelSize,
        borderRadius: Radii.full,
      }}
      resizeMode="cover"
    />
  ) : (
    <View
      style={[
        styles.fallback,
        {
          width: pixelSize,
          height: pixelSize,
          borderRadius: Radii.full,
        },
      ]}
    >
      <Text
        style={[
          styles.initials,
          {
            fontSize,
            lineHeight: Math.round(fontSize * 1.2),
          },
        ]}
      >
        {initials || '?'}
      </Text>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.8}
        style={containerStyle}
        accessibilityRole="imagebutton"
      >
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={containerStyle}>{content}</View>;
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.neutral.gray100,
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.neutral.gray100, // #F3F4F6
  },
  initials: {
    fontFamily: FontFamily.semiBold,
    color: Colors.neutral.gray700, // #374151
    textAlign: 'center',
  },
});
