// PrimaryButton — the main CTA button of FORAY
// Approved Design: Bright olive background, dark readable text, clear pressed state.

import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  View,
  type TouchableOpacityProps,
} from 'react-native';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../theme';

interface PrimaryButtonProps extends Omit<TouchableOpacityProps, 'style'> {
  title: string;
  isLoading?: boolean;
  disabled?: boolean;
  variant?: 'solid' | 'outline';
}

export function PrimaryButton({
  title,
  isLoading = false,
  disabled = false,
  variant = 'solid',
  ...rest
}: PrimaryButtonProps) {
  const isDisabled = disabled || isLoading;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      activeOpacity={0.82}
      disabled={isDisabled}
      style={[
        styles.base,
        variant === 'solid' ? styles.solid : styles.outline,
        isDisabled && styles.disabled,
      ]}
      {...rest}
    >
      {isLoading ? (
        <View style={styles.loaderRow}>
          <ActivityIndicator
            size="small"
            color={variant === 'solid' ? '#000000' : '#FFFFFF'}
          />
          <Text
            style={[
              styles.label,
              variant === 'outline' && styles.labelOutline,
              isDisabled && styles.labelDisabled,
              { marginLeft: Spacing[2] },
            ]}
          >
            {title}
          </Text>
        </View>
      ) : (
        <Text
          style={[
            styles.label,
            variant === 'outline' && styles.labelOutline,
            isDisabled && styles.labelDisabled,
          ]}
        >
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 52,
    borderRadius: Radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing[6],
    width: '100%',
  },
  solid: {
    backgroundColor: '#E9E4DC', // Warm ivory editorial CTA
    borderWidth: 0,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  outline: {
    backgroundColor: '#191B20',
    borderWidth: 1,
    borderColor: 'rgba(233, 228, 220, 0.16)',
  },
  disabled: {
    opacity: 0.45,
    backgroundColor: '#191B20',
    borderColor: 'rgba(233, 228, 220, 0.10)',
    shadowOpacity: 0,
    elevation: 0,
  },
  loaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.button,
    color: '#000000',
    letterSpacing: 0.2,
  },
  labelOutline: {
    color: '#E9E4DC',
    fontFamily: FontFamily.semiBold,
  },
  labelDisabled: {
    color: '#78756E',
  },
});
