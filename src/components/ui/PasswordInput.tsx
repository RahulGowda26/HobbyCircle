// PasswordInput — text input with visibility toggle
// Approved Design: Dark-glass surface (#0C111A), silver-blue edge border, olive focus indicator (#849B42).

import React, { forwardRef, useState, useRef, useImperativeHandle } from 'react';
import {
  View,
  Text,
  TextInput as RNTextInput,
  TouchableOpacity,
  Pressable,
  Platform,
  StyleSheet,
  type TextInputProps,
} from 'react-native';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../theme';

interface PasswordInputProps extends Omit<TextInputProps, 'secureTextEntry'> {
  label: string;
  error?: string;
  hint?: string;
}

export const PasswordInput = forwardRef<RNTextInput, PasswordInputProps>(
  ({ label, error, hint, style, onFocus, onBlur, ...rest }, ref) => {
    const [isFocused, setIsFocused] = useState(false);
    const [isVisible, setIsVisible] = useState(false);
    const internalRef = useRef<RNTextInput>(null);

    useImperativeHandle(ref, () => internalRef.current as RNTextInput);

    const isSecure = !isVisible;
    const effectiveFontFamily =
      Platform.OS === 'android' && isSecure ? undefined : FontFamily.regular;

    return (
      <View style={styles.wrapper}>
        <Text style={styles.label} accessibilityElementsHidden>
          {label}
        </Text>
        <Pressable
          onPress={() => internalRef.current?.focus()}
          style={[
            styles.inputContainer,
            isFocused && styles.inputContainerFocused,
            error ? styles.inputContainerError : null,
          ]}
        >
          <RNTextInput
            ref={internalRef}
            accessibilityLabel={label}
            accessibilityHint={hint}
            style={[
              styles.input,
              { fontFamily: effectiveFontFamily },
              style,
            ]}
            placeholderTextColor={Colors.text.muted}
            secureTextEntry={isSecure}
            onFocus={(e) => {
              setIsFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setIsFocused(false);
              onBlur?.(e);
            }}
            autoCorrect={false}
            autoCapitalize="none"
            autoComplete="password"
            {...rest}
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={isVisible ? 'Hide password' : 'Show password'}
            onPress={() => setIsVisible(!isVisible)}
            style={styles.visibilityToggle}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={styles.visibilityIcon}>
              {isVisible ? '🙈' : '👁️'}
            </Text>
          </TouchableOpacity>
        </Pressable>
        {error ? (
          <Text
            style={styles.errorText}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            {error}
          </Text>
        ) : hint ? (
          <Text style={styles.hintText}>{hint}</Text>
        ) : null}
      </View>
    );
  }
);

PasswordInput.displayName = 'PasswordInput';

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    marginBottom: Spacing[4],
  },
  label: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: Colors.text.secondary, // #C0C5CC
    marginBottom: Spacing[1.5],
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: Radii.md,
    borderWidth: 1.5,
    borderColor: Colors.glass.edgeHighlight, // Silver-blue edge reflection
    backgroundColor: Colors.glass.primaryCard, // #0C111A
    paddingHorizontal: Spacing[4],
  },
  inputContainerFocused: {
    borderColor: Colors.olive.primary, // Olive focus indicator #849B42
    backgroundColor: Colors.glass.secondaryCard, // #101722
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 2,
  },
  inputContainerError: {
    borderColor: Colors.semantic.error,
    backgroundColor: Colors.semantic.errorLight,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: FontSize.base,
    color: Colors.text.primary, // #FFFFFF
    textAlignVertical: 'center',
    paddingVertical: 0,
  },
  visibilityToggle: {
    padding: Spacing[1],
  },
  visibilityIcon: {
    fontSize: 16,
  },
  errorText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.semantic.error,
    marginTop: Spacing[1],
  },
  hintText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.text.muted,
    marginTop: Spacing[1],
  },
});
