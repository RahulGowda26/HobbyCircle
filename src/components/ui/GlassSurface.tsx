import React from 'react';
import {
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
  type StyleProp,
  type TouchableOpacityProps,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../../theme';
import {
  getGlassTokens,
  type GlassLevel,
  type GlassPaletteTokens,
} from '../../theme/glass';

export { getGlassTokens, type GlassLevel, type GlassPaletteTokens };

export function useGlassTokens(): GlassPaletteTokens {
  const { isDark } = useAppTheme();
  return getGlassTokens(isDark);
}

export interface GlassSurfaceProps extends ViewProps {
  children?: React.ReactNode;
  level?: GlassLevel;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  onPress?: () => void;
  activeOpacity?: number;
  disabled?: boolean;
}

/**
 * Adaptive crystal-clear glass surface with translucent frost tinting,
 * subtle specular edge reflection, fine border, and depth shadow across Light and Dark themes.
 */
export function GlassSurface({
  children,
  level = 'primary',
  borderRadius = 16,
  style,
  contentStyle,
  onPress,
  activeOpacity = 0.86,
  disabled = false,
  ...rest
}: GlassSurfaceProps) {
  const tokens = useGlassTokens();

  const outerShadowStyle: ViewStyle =
    Platform.OS === 'ios'
      ? {
          shadowColor: tokens.shadowColor,
          shadowOffset: { width: 0, height: level === 'primary' ? 8 : 4 },
          shadowOpacity: tokens.shadowOpacity[level],
          shadowRadius: level === 'primary' ? 18 : 10,
        }
      : {
          elevation: tokens.isDark ? 0 : level === 'primary' ? 2 : 1,
        };

  const containerStyle: StyleProp<ViewStyle> = [
    styles.base,
    outerShadowStyle,
    {
      borderRadius,
      backgroundColor: tokens.surfaceBg[level],
      borderColor: tokens.borderColor[level],
    },
    style,
  ];

  const innerContent = (
    <>
      <LinearGradient
        pointerEvents="none"
        colors={tokens.sheenColors[level]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius }]}
      />
      <LinearGradient
        pointerEvents="none"
        colors={tokens.specularColors}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={[
          styles.topSpecular,
          { borderTopLeftRadius: borderRadius, borderTopRightRadius: borderRadius },
        ]}
      />
      {contentStyle ? <View style={contentStyle}>{children}</View> : children}
    </>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={activeOpacity}
        onPress={onPress}
        disabled={disabled}
        style={containerStyle}
        accessibilityRole="button"
        {...(rest as TouchableOpacityProps)}
      >
        {innerContent}
      </TouchableOpacity>
    );
  }

  return (
    <View style={containerStyle} {...rest}>
      {innerContent}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth > 0 ? Math.max(StyleSheet.hairlineWidth, 0.85) : 1,
  },
  topSpecular: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
  },
});

export default GlassSurface;
