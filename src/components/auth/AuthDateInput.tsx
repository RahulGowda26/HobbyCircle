// AuthDateInput — Premium 3-part Date of Birth input with 18+ eligibility validation

import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  type NativeSyntheticEvent,
  type TextInputKeyPressEventData,
} from 'react-native';
import { FontFamily } from '../../theme';

interface AuthDateInputProps {
  label?: string;
  initialValue?: string; // YYYY-MM-DD
  onChangeDate: (dateStr: string, isValid: boolean, errorMsg?: string) => void;
  error?: string | null;
}

export function AuthDateInput({
  label = 'DATE OF BIRTH',
  initialValue,
  onChangeDate,
  error: externalError,
}: AuthDateInputProps) {
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [internalError, setInternalError] = useState<string | null>(null);

  const [dayFocused, setDayFocused] = useState(false);
  const [monthFocused, setMonthFocused] = useState(false);
  const [yearFocused, setYearFocused] = useState(false);

  const dayRef = useRef<TextInput>(null);
  const monthRef = useRef<TextInput>(null);
  const yearRef = useRef<TextInput>(null);

  // Initialize from initialValue if provided (YYYY-MM-DD)
  useEffect(() => {
    if (initialValue) {
      const parts = initialValue.split('-');
      if (parts.length === 3) {
        setYear(parts[0]);
        setMonth(parts[1]);
        setDay(parts[2]);
      }
    }
  }, [initialValue]);

  // Validate whenever day, month, or year changes
  const validateAndNotify = (dStr: string, mStr: string, yStr: string) => {
    // If all are empty
    if (!dStr && !mStr && !yStr) {
      setInternalError(null);
      onChangeDate('', false);
      return;
    }

    // If partially filled
    if (dStr.length < 1 || mStr.length < 1 || yStr.length < 4) {
      setInternalError(null);
      onChangeDate('', false);
      return;
    }

    const d = parseInt(dStr, 10);
    const m = parseInt(mStr, 10);
    const y = parseInt(yStr, 10);

    if (isNaN(d) || isNaN(m) || isNaN(y)) {
      const msg = 'Please enter a valid date of birth.';
      setInternalError(msg);
      onChangeDate('', false, msg);
      return;
    }

    if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1920 || y > new Date().getFullYear()) {
      const msg = 'Please enter a valid calendar date.';
      setInternalError(msg);
      onChangeDate('', false, msg);
      return;
    }

    // Days in month check
    const daysInMonth = new Date(y, m, 0).getDate();
    if (d > daysInMonth) {
      const msg = `Invalid date for the selected month.`;
      setInternalError(msg);
      onChangeDate('', false, msg);
      return;
    }

    // Age validation (18+ mandatory)
    const birthDate = new Date(Date.UTC(y, m - 1, d));
    const now = new Date();
    const ageDiffMs = now.getTime() - birthDate.getTime();
    const ageDate = new Date(ageDiffMs);
    const calculatedAge = Math.abs(ageDate.getUTCFullYear() - 1970);

    if (calculatedAge < 18) {
      const msg = 'FORAY is an 18+ community. You must be at least 18 years old to join.';
      setInternalError(msg);
      onChangeDate('', false, msg);
      return;
    }

    const formatted = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    setInternalError(null);
    onChangeDate(formatted, true);
  };

  const handleDayChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '').slice(0, 2);
    setDay(cleaned);
    validateAndNotify(cleaned, month, year);

    if (cleaned.length === 2) {
      monthRef.current?.focus();
    }
  };

  const handleMonthChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '').slice(0, 2);
    setMonth(cleaned);
    validateAndNotify(day, cleaned, year);

    if (cleaned.length === 2) {
      yearRef.current?.focus();
    }
  };

  const handleYearChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '').slice(0, 4);
    setYear(cleaned);
    validateAndNotify(day, month, cleaned);
  };

  const handleMonthKeyPress = (e: NativeSyntheticEvent<TextInputKeyPressEventData>) => {
    if (e.nativeEvent.key === 'Backspace' && month === '') {
      dayRef.current?.focus();
    }
  };

  const handleYearKeyPress = (e: NativeSyntheticEvent<TextInputKeyPressEventData>) => {
    if (e.nativeEvent.key === 'Backspace' && year === '') {
      monthRef.current?.focus();
    }
  };

  const displayError = externalError || internalError;

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.row}>
        {/* Day */}
        <View
          style={[
            styles.partContainer,
            dayFocused && styles.partFocused,
            Boolean(displayError) && styles.partError,
          ]}
        >
          <TextInput
            ref={dayRef}
            style={styles.partInput}
            value={day}
            onChangeText={handleDayChange}
            placeholder="DD"
            placeholderTextColor="#6B7280"
            keyboardType="number-pad"
            maxLength={2}
            onFocus={() => setDayFocused(true)}
            onBlur={() => setDayFocused(false)}
            selectionColor="#FFFFFF"
          />
        </View>

        <Text style={styles.separator}>/</Text>

        {/* Month */}
        <View
          style={[
            styles.partContainer,
            monthFocused && styles.partFocused,
            Boolean(displayError) && styles.partError,
          ]}
        >
          <TextInput
            ref={monthRef}
            style={styles.partInput}
            value={month}
            onChangeText={handleMonthChange}
            onKeyPress={handleMonthKeyPress}
            placeholder="MM"
            placeholderTextColor="#6B7280"
            keyboardType="number-pad"
            maxLength={2}
            onFocus={() => setMonthFocused(true)}
            onBlur={() => setMonthFocused(false)}
            selectionColor="#FFFFFF"
          />
        </View>

        <Text style={styles.separator}>/</Text>

        {/* Year */}
        <View
          style={[
            styles.yearPartContainer,
            yearFocused && styles.partFocused,
            Boolean(displayError) && styles.partError,
          ]}
        >
          <TextInput
            ref={yearRef}
            style={styles.partInput}
            value={year}
            onChangeText={handleYearChange}
            onKeyPress={handleYearKeyPress}
            placeholder="YYYY"
            placeholderTextColor="#6B7280"
            keyboardType="number-pad"
            maxLength={4}
            onFocus={() => setYearFocused(true)}
            onBlur={() => setYearFocused(false)}
            selectionColor="#FFFFFF"
          />
        </View>
      </View>

      {displayError ? (
        <Text style={styles.errorText}>{displayError}</Text>
      ) : (
        <Text style={styles.helperText}>Must be at least 18 years old.</Text>
      )}
    </View>
  );
}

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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  partContainer: {
    flex: 1,
    height: 52,
    backgroundColor: '#141518',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#24272E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  yearPartContainer: {
    flex: 1.5,
    height: 52,
    backgroundColor: '#141518',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#24272E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  partFocused: {
    borderColor: '#4B5162',
  },
  partError: {
    borderColor: '#EF4444',
  },
  partInput: {
    fontFamily: FontFamily.medium,
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
    width: '100%',
    padding: 0,
  },
  separator: {
    color: '#4B5162',
    fontSize: 18,
    marginHorizontal: 8,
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
