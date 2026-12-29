// ProfileStep (Step 1) — "First, tell us about yourself" with single grouped DOB container

import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Colors, FontFamily, FontSize, Spacing } from '../../../theme';
import { PrimaryButton } from '../../../components/ui/PrimaryButton';
import { ErrorMessage } from '../../../components/ui/ErrorMessage';
import type { ProfileRow } from '../../../types/database';

interface ProfileStepProps {
  initialProfile: ProfileRow | null;
  onSave: (data: { firstName: string; dateOfBirth: string }) => Promise<void>;
  isLoading: boolean;
}

export function ProfileStep({ initialProfile, onSave, isLoading }: ProfileStepProps) {
  const [firstName, setFirstName] = useState(initialProfile?.first_name ?? '');

  const initialDob = initialProfile?.date_of_birth ? new Date(initialProfile.date_of_birth) : null;
  const [day, setDay] = useState(initialDob ? String(initialDob.getUTCDate()).padStart(2, '0') : '');
  const [month, setMonth] = useState(initialDob ? String(initialDob.getUTCMonth() + 1).padStart(2, '0') : '');
  const [year, setYear] = useState(initialDob ? String(initialDob.getUTCFullYear()) : '');

  const monthRef = useRef<TextInput>(null);
  const yearRef = useRef<TextInput>(null);

  const [error, setError] = useState<string | null>(null);

  const validateAndProceed = async () => {
    setError(null);

    const trimmedName = firstName.trim();
    if (!trimmedName) {
      setError('Please enter your first name.');
      return;
    }
    if (trimmedName.length < 2) {
      setError('First name must be at least 2 characters.');
      return;
    }
    if (trimmedName.length > 50) {
      setError('First name cannot exceed 50 characters.');
      return;
    }

    const dayNum = parseInt(day, 10);
    const monthNum = parseInt(month, 10);
    const yearNum = parseInt(year, 10);
    const currentYear = new Date().getFullYear();

    if (
      isNaN(dayNum) ||
      isNaN(monthNum) ||
      isNaN(yearNum) ||
      dayNum < 1 ||
      dayNum > 31 ||
      monthNum < 1 ||
      monthNum > 12 ||
      yearNum < 1920 ||
      yearNum > currentYear
    ) {
      setError('Please enter a valid date of birth (DD / MM / YYYY).');
      return;
    }

    const birthDate = new Date(Date.UTC(yearNum, monthNum - 1, dayNum));
    if (
      birthDate.getUTCFullYear() !== yearNum ||
      birthDate.getUTCMonth() !== monthNum - 1 ||
      birthDate.getUTCDate() !== dayNum
    ) {
      setError('That date does not exist on the calendar.');
      return;
    }

    const today = new Date();
    if (birthDate > today) {
      setError('Date of birth cannot be in the future.');
      return;
    }

    let age = today.getFullYear() - birthDate.getUTCFullYear();
    const monthDiff = today.getMonth() - birthDate.getUTCMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getUTCDate())) {
      age--;
    }

    if (age < 18) {
      setError('Foray is currently available for people 18 and older.');
      return;
    }

    const formattedDob = `${yearNum}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;

    try {
      await onSave({
        firstName: trimmedName,
        dateOfBirth: formattedDob,
      });
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save profile. Please try again.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerContainer}>
          <Text style={styles.title}>First, tell us about yourself</Text>
          <Text style={styles.supportingText}>
            Tell us a little about yourself so we can find better matches.
          </Text>
        </View>

        {error ? <ErrorMessage message={error} /> : null}

        {/* First Name Field */}
        <View style={styles.fieldBlock}>
          <Text style={styles.fieldLabel}>First name</Text>
          <TextInput
            style={styles.textInput}
            placeholder="e.g. Rahul"
            placeholderTextColor={Colors.neutral.gray400}
            value={firstName}
            onChangeText={(text) => {
              setFirstName(text);
              if (error) setError(null);
            }}
            maxLength={50}
            autoCapitalize="words"
            autoCorrect={false}
          />
        </View>

        {/* Unified Date of Birth Input Container */}
        <View style={styles.fieldBlock}>
          <Text style={styles.fieldLabel}>Date of birth</Text>
          <Text style={styles.fieldHelper}>
            Must be 18 or older. Never displayed on your public profile.
          </Text>

          <View style={styles.dobGroupedContainer}>
            <TextInput
              style={styles.dobInputPart}
              placeholder="DD"
              placeholderTextColor={Colors.neutral.gray400}
              value={day}
              onChangeText={(val) => {
                const clean = val.replace(/[^0-9]/g, '');
                setDay(clean);
                if (clean.length === 2) monthRef.current?.focus();
                if (error) setError(null);
              }}
              maxLength={2}
              keyboardType="number-pad"
            />

            <Text style={styles.dobDivider}>/</Text>

            <TextInput
              ref={monthRef}
              style={styles.dobInputPart}
              placeholder="MM"
              placeholderTextColor={Colors.neutral.gray400}
              value={month}
              onChangeText={(val) => {
                const clean = val.replace(/[^0-9]/g, '');
                setMonth(clean);
                if (clean.length === 2) yearRef.current?.focus();
                if (error) setError(null);
              }}
              maxLength={2}
              keyboardType="number-pad"
            />

            <Text style={styles.dobDivider}>/</Text>

            <TextInput
              ref={yearRef}
              style={[styles.dobInputPart, { flex: 1.4 }]}
              placeholder="YYYY"
              placeholderTextColor={Colors.neutral.gray400}
              value={year}
              onChangeText={(val) => {
                setYear(val.replace(/[^0-9]/g, ''));
                if (error) setError(null);
              }}
              maxLength={4}
              keyboardType="number-pad"
            />
          </View>
        </View>

        <View style={styles.buttonWrapper}>
          <PrimaryButton
            title="Continue"
            onPress={validateAndProceed}
            isLoading={isLoading}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: Colors.neutral.offWhite,
  },
  scrollContent: {
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[5],
    paddingBottom: 100,
  },
  headerContainer: {
    marginBottom: Spacing[6],
  },
  title: {
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.displaySm,
    color: Colors.neutral.white,
    marginBottom: Spacing[2],
  },
  supportingText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: Colors.neutral.gray400,
    lineHeight: 22,
  },
  fieldBlock: {
    marginBottom: Spacing[6],
  },
  fieldLabel: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: Colors.neutral.white,
    marginBottom: Spacing[2],
  },
  fieldHelper: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray400,
    marginBottom: Spacing[3],
  },
  textInput: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: Colors.neutral.white,
    backgroundColor: Colors.surface.card,
    borderWidth: 1.5,
    borderColor: Colors.neutral.gray200,
    borderRadius: 14,
    paddingHorizontal: Spacing[4],
    height: 56,
  },
  dobGroupedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface.card,
    borderWidth: 1.5,
    borderColor: Colors.neutral.gray200,
    borderRadius: 14,
    height: 56,
    paddingHorizontal: Spacing[4],
  },
  dobInputPart: {
    flex: 1,
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.base,
    color: Colors.neutral.white,
    textAlign: 'center',
    paddingVertical: 0,
  },
  dobDivider: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: Colors.neutral.gray300,
    paddingHorizontal: Spacing[2],
  },
  buttonWrapper: {
    marginTop: Spacing[6],
  },
});
