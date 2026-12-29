// AuthTextInput — Premium minimal dark charcoal input surface with subtle grey borders

import React, { useState, forwardRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  type TextInputProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../theme';

export interface AuthTextInputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  helperText?: string | null;
  containerStyle?: StyleProp<ViewStyle>;
  isPassword?: boolean;
}

export const AuthTextInput = forwardRef<TextInput, AuthTextInputProps>(
  (
    {
      label,
      error,
      helperText,
      containerStyle,
      isPassword = false,
      secureTextEntry,
      style,
      onFocus,
      onBlur,
      ...restProps
    },
    ref
  ) => {
    const [isFocused, setIsFocused] = useState(false);
    const [isSecure, setIsSecure] = useState(secureTextEntry ?? isPassword);

    const handleFocus = (e: any) => {
      setIsFocused(true);
      onFocus?.(e);
    };

    const handleBlur = (e: any) => {
      setIsFocused(false);
      onBlur?.(e);
    };

    const hasError = Boolean(error);

    return (
      <View style={[styles.wrapper, containerStyle]}>
        {label ? <Text style={styles.label}>{label}</Text> : null}
        <View
          style={[
            styles.inputContainer,
            isFocused && styles.inputFocused,
            hasError && styles.inputError,
          ]}
        >
          <TextInput
            ref={ref}
            style={[styles.input, style]}
            placeholderTextColor="#6B7280"
            secureTextEntry={isPassword ? isSecure : false}
            onFocus={handleFocus}
            onBlur={handleBlur}
            selectionColor="#FFFFFF"
            {...restProps}
          />
          {isPassword ? (
            <TouchableOpacity
              onPress={() => setIsSecure(!isSecure)}
              activeOpacity={0.7}
              style={styles.eyeButton}
              accessibilityRole="button"
              accessibilityLabel={isSecure ? 'Show password' : 'Hide password'}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons
                name={isSecure ? 'eye-outline' : 'eye-off-outline'}
                size={20}
                color="#9CA3AF"
              />
            </TouchableOpacity>
          ) : null}
        </View>
        {hasError ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : helperText ? (
          <Text style={styles.helperText}>{helperText}</Text>
        ) : null}
      </View>
    );
  }
);

AuthTextInput.displayName = 'AuthTextInput';

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 18,
  },
  label: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#9CA3AF',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  inputContainer: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141518', // Dark charcoal surface
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#24272E', // Subtle thin grey border
    paddingHorizontal: 16,
  },
  inputFocused: {
    borderColor: '#4B5162', // Elevated subtle border on focus
  },
  inputError: {
    borderColor: '#EF4444',
  },
  input: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: '#FFFFFF',
    height: '100%',
    padding: 0,
  },
  eyeButton: {
    paddingLeft: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#EF4444',
    marginTop: 6,
    lineHeight: 16,
  },
  helperText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#6B7280',
    marginTop: 6,
    lineHeight: 16,
  },
});
