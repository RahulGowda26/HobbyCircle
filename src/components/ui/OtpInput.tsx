// OtpInput — 6-digit segmented OTP code input in dark mode
// Approved Design: Dark-glass cell (#0C111A), silver-blue border, olive focused border (#849B42) and cursor.

import React, { useRef, useState } from 'react';
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  Pressable,
  Platform,
} from 'react-native';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../theme';

interface OtpInputProps {
  length?: number;
  value: string;
  onChange: (code: string) => void;
  onComplete?: (code: string) => void;
  error?: boolean;
}

export function OtpInput({
  length = 6,
  value,
  onChange,
  onComplete,
  error = false,
}: OtpInputProps) {
  const inputRef = useRef<TextInput>(null);
  const [isFocused, setIsFocused] = useState(false);

  const digits = value.padEnd(length, ' ').slice(0, length).split('');

  const handleChangeText = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '').slice(0, length);
    onChange(cleaned);
    if (cleaned.length === length) {
      onComplete?.(cleaned);
    }
  };

  const handleContainerPress = () => {
    inputRef.current?.focus();
  };

  return (
    <Pressable
      onPress={handleContainerPress}
      style={styles.container}
      accessibilityRole="none"
      accessibilityLabel="6-digit verification code"
    >
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={handleChangeText}
        maxLength={length}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        style={styles.hiddenInput}
        caretHidden
      />

      <View style={styles.cellsRow}>
        {digits.map((digit, index) => {
          const isCurrent = isFocused && index === Math.min(value.length, length - 1);
          const hasValue = digit.trim().length > 0;

          return (
            <View
              key={index}
              style={[
                styles.cell,
                isCurrent && styles.cellFocused,
                hasValue && styles.cellFilled,
                error && styles.cellError,
              ]}
            >
              <Text style={styles.digitText}>
                {hasValue ? digit : ''}
              </Text>
              {isCurrent && !hasValue && <View style={styles.cursor} />}
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    marginVertical: Spacing[4],
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  cellsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing[2.5],
    width: '100%',
  },
  cell: {
    width: 48,
    height: 56,
    borderRadius: Radii.md,
    borderWidth: 1.5,
    borderColor: Colors.glass.edgeHighlight, // Silver-blue edge reflection
    backgroundColor: Colors.glass.primaryCard, // #0C111A
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellFocused: {
    borderColor: Colors.olive.primary, // #849B42
    borderWidth: 2,
    backgroundColor: Colors.glass.secondaryCard, // #101722
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 3,
  },
  cellFilled: {
    borderColor: Colors.glass.edgeHighlight,
  },
  cellError: {
    borderColor: Colors.semantic.error,
    backgroundColor: Colors.semantic.errorLight,
  },
  digitText: {
    fontFamily: Platform.OS === 'android' ? undefined : FontFamily.bold,
    fontWeight: '700',
    fontSize: FontSize.h3,
    color: Colors.text.primary, // #FFFFFF
  },
  cursor: {
    position: 'absolute',
    bottom: 12,
    width: 16,
    height: 2,
    backgroundColor: '#FFFFFF', // Neutral cursor
    borderRadius: 1,
  },
});
