import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  View,
  type TouchableOpacityProps,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../theme';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'text' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<TouchableOpacityProps, 'style'> {
  title?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Button({
  title,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  icon,
  iconPosition = 'left',
  children,
  style,
  textStyle,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || isLoading;

  const containerStyles = [
    styles.base,
    styles[size],
    styles[variant],
    isDisabled && styles.disabled,
    style,
  ];

  const labelStyles = [
    styles.label,
    styles[`${size}Label` as keyof typeof styles],
    styles[`${variant}Label` as keyof typeof styles],
    isDisabled && styles.labelDisabled,
    textStyle,
  ];

  const spinnerColor = variant === 'primary' ? '#050505' : Colors.neutral.white;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      activeOpacity={0.8}
      disabled={isDisabled}
      style={containerStyles}
      {...rest}
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={spinnerColor} />
      ) : (
        <View style={styles.contentRow}>
          {icon && iconPosition === 'left' && (
            <View style={styles.leftIconWrapper}>{icon}</View>
          )}
          {title ? <Text style={labelStyles}>{title}</Text> : null}
          {children}
          {icon && iconPosition === 'right' && (
            <View style={styles.rightIconWrapper}>{icon}</View>
          )}
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leftIconWrapper: {
    marginRight: Spacing[2],
  },
  rightIconWrapper: {
    marginLeft: Spacing[2],
  },

  // Sizes
  sm: {
    minHeight: 36,
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[1.5],
  },
  md: {
    minHeight: 44,
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[2.5],
  },
  lg: {
    minHeight: 50,
    paddingHorizontal: Spacing[6],
    paddingVertical: Spacing[3],
  },

  // Variants
  primary: {
    backgroundColor: '#E9E4DC', // Warm ivory primary CTA
    borderWidth: 0,
  },
  secondary: {
    backgroundColor: '#191B20',
    borderWidth: 1,
    borderColor: 'rgba(233, 228, 220, 0.14)',
  },
  outline: {
    backgroundColor: Colors.transparent,
    borderWidth: 1.5,
    borderColor: '#E9E4DC',
  },
  text: {
    backgroundColor: Colors.transparent,
    minHeight: 36,
    paddingHorizontal: Spacing[2],
  },
  destructive: {
    backgroundColor: '#873F37', // Editorial burgundy destructive CTA
  },

  disabled: {
    opacity: 0.45,
    backgroundColor: '#191B20',
  },

  // Text labels
  label: {
    fontFamily: FontFamily.bold,
    textAlign: 'center',
  },
  smLabel: {
    fontSize: 13,
    lineHeight: 18,
  },
  mdLabel: {
    fontSize: FontSize.body,
    lineHeight: 20,
  },
  lgLabel: {
    fontSize: FontSize.card,
    lineHeight: 22,
  },

  primaryLabel: {
    color: '#000000', // High contrast dark text on white
    fontWeight: '700',
  },
  secondaryLabel: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  outlineLabel: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  textLabel: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  destructiveLabel: {
    color: Colors.neutral.white,
    fontWeight: '700',
  },
  labelDisabled: {
    color: Colors.text.disabled,
  },
});
