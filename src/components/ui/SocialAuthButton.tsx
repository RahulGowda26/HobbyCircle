// SocialAuthButton — Premium, high-contrast social authentication button for Google & Apple

import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  View,
  type TouchableOpacityProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../theme';

interface SocialAuthButtonProps extends Omit<TouchableOpacityProps, 'style'> {
  provider: 'google' | 'apple';
  isConfigured?: boolean;
}

export function SocialAuthButton({
  provider,
  isConfigured = false,
  disabled,
  onPress,
  ...rest
}: SocialAuthButtonProps) {
  const label =
    provider === 'google' ? 'Continue with Google' : 'Continue with Apple';

  const isDisabled = disabled || !isConfigured;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={!isConfigured ? 'Requires configuration' : undefined}
      accessibilityState={{ disabled: isDisabled }}
      activeOpacity={0.85}
      disabled={isDisabled}
      onPress={isConfigured ? onPress : undefined}
      style={[styles.base, isDisabled && styles.disabled]}
      {...rest}
    >
      <View style={styles.inner}>
        {provider === 'apple' ? (
          <Ionicons name="logo-apple" size={20} color="#FFFFFF" style={styles.icon} />
        ) : (
          <View style={styles.googleIconBadge}>
            <Ionicons name="logo-google" size={17} color="#4285F4" />
          </View>
        )}
        <Text style={[styles.label, isDisabled && styles.labelDisabled]}>
          {label}
        </Text>
        {!isConfigured && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Setup required</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: '#1E2330',
    backgroundColor: '#12141C',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing[4],
    width: '100%',
    shadowColor: '#08090C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  disabled: {
    opacity: 0.55,
    backgroundColor: Colors.neutral.gray100,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    gap: 10,
  },
  icon: {
    marginRight: 2,
  },
  googleIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#2A2B30',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#FFFFFF',
    letterSpacing: 0.1,
  },
  labelDisabled: {
    color: Colors.neutral.gray400,
  },
  badge: {
    backgroundColor: Colors.neutral.gray100,
    paddingHorizontal: Spacing[2],
    paddingVertical: 2,
    borderRadius: Radii.full,
    marginLeft: Spacing[1],
  },
  badgeText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xxs,
    color: Colors.neutral.gray400,
  },
});
