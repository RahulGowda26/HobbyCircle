// FormTextInput — styled text input for auth and forms
// Approved Design: Dark-glass surface (#0C111A), silver-blue edge border, olive focus indicator (#849B42).

import React, { forwardRef, useState } from 'react';
import {
  View,
  Text,
  TextInput as RNTextInput,
  StyleSheet,
  type TextInputProps,
} from 'react-native';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../theme';

interface FormTextInputProps extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
}

export const FormTextInput = forwardRef<RNTextInput, FormTextInputProps>(
  ({ label, error, hint, style, ...rest }, ref) => {
    const [isFocused, setIsFocused] = useState(false);

    return (
      <View style={styles.wrapper}>
        <Text style={styles.label} accessibilityElementsHidden>
          {label}
        </Text>
        <RNTextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={hint}
          style={[
            styles.input,
            isFocused && styles.inputFocused,
            error ? styles.inputError : null,
            style,
          ]}
          placeholderTextColor={Colors.text.muted}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          autoCorrect={false}
          autoCapitalize="none"
          {...rest}
        />
        {error ? (
          <Text style={styles.errorText} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : hint ? (
          <Text style={styles.hintText}>{hint}</Text>
        ) : null}
      </View>
    );
  }
);

FormTextInput.displayName = 'FormTextInput';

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
  input: {
    height: 52,
    borderRadius: Radii.md,
    borderWidth: 1.5,
    borderColor: Colors.glass.edgeHighlight, // Silver-blue edge reflection
    backgroundColor: Colors.glass.primaryCard, // #0C111A
    paddingHorizontal: Spacing[4],
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: Colors.text.primary, // #FFFFFF
  },
  inputFocused: {
    borderColor: Colors.olive.primary, // Olive focus indicator #849B42
    backgroundColor: Colors.glass.secondaryCard, // #101722
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 2,
  },
  inputError: {
    borderColor: Colors.semantic.error,
    backgroundColor: Colors.semantic.errorLight,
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
