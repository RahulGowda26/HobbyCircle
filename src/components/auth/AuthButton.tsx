// AuthButton — Premium high-contrast action button (White background, black text)

import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { FontFamily } from '../../theme';

interface AuthButtonProps {
  title: string;
  onPress: () => void;
  isLoading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  variant?: 'primary' | 'secondary' | 'ghost';
  accessibilityLabel?: string;
  id?: string;
}

export function AuthButton({
  title,
  onPress,
  isLoading = false,
  disabled = false,
  style,
  textStyle,
  variant = 'primary',
  accessibilityLabel,
  id,
}: AuthButtonProps) {
  const isPrimary = variant === 'primary';
  const isSecondary = variant === 'secondary';
  const isDisabled = disabled || isLoading;

  return (
    <TouchableOpacity
      id={id}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      activeOpacity={0.85}
      onPress={onPress}
      disabled={isDisabled}
      style={[
        styles.baseButton,
        isPrimary && styles.primaryButton,
        isSecondary && styles.secondaryButton,
        variant === 'ghost' && styles.ghostButton,
        isDisabled && styles.disabledButton,
        style,
      ]}
    >
      {isLoading ? (
        <ActivityIndicator
          size="small"
          color={isPrimary ? '#000000' : '#FFFFFF'}
        />
      ) : (
        <Text
          style={[
            styles.baseText,
            isPrimary && styles.primaryText,
            isSecondary && styles.secondaryText,
            variant === 'ghost' && styles.ghostText,
            isDisabled && styles.disabledText,
            textStyle,
          ]}
        >
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  baseButton: {
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginVertical: 8,
  },
  primaryButton: {
    backgroundColor: '#FFFFFF', // High contrast white
  },
  secondaryButton: {
    backgroundColor: '#141518',
    borderWidth: 1,
    borderColor: '#24272E',
  },
  ghostButton: {
    backgroundColor: 'transparent',
  },
  disabledButton: {
    backgroundColor: '#1E2024',
    borderWidth: 0,
    opacity: 0.6,
  },
  baseText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    letterSpacing: 0.2,
  },
  primaryText: {
    color: '#000000', // Pure black text on white
  },
  secondaryText: {
    color: '#FFFFFF',
  },
  ghostText: {
    color: '#9CA3AF',
  },
  disabledText: {
    color: '#6B7280',
  },
});
