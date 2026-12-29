// UpdatePasswordScreen — Update password during auth recovery flow
// Preserves exact HobbyCircle design system and UI components

import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { AuthService } from '../../services/auth.service';
import { PasswordInput } from '../../components/ui/PasswordInput';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { ErrorMessage } from '../../components/ui/ErrorMessage';
import { AppDialog } from '../../components/ui';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../theme';

const MIN_PASSWORD_LENGTH = 8;

interface FormErrors {
  password?: string;
  confirmPassword?: string;
}

function validatePassword(password: string): string | undefined {
  if (!password) return 'Password is required.';
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
}

function validateConfirmPassword(password: string, confirm: string): string | undefined {
  if (!confirm) return 'Please confirm your password.';
  if (password !== confirm) return "Passwords don't match.";
}

export function UpdatePasswordScreen() {
  const { completePasswordRecovery, cancelPasswordRecovery } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleUpdatePassword() {
    Keyboard.dismiss();
    setFormError(null);

    const pErr = validatePassword(password);
    const cErr = validateConfirmPassword(password, confirmPassword);

    const errors: FormErrors = {
      password: pErr,
      confirmPassword: cErr,
    };

    setFieldErrors(errors);
    if (pErr || cErr) return;

    setIsLoading(true);
    try {
      await AuthService.updatePassword(password);
      AppDialog.success({
        title: 'Password Updated',
        message: 'Your password has been reset successfully.',
        confirmLabel: 'Continue',
        onConfirm: () => completePasswordRecovery(),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update password. Please try again.';
      setFormError(message);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Cancel password update"
            onPress={cancelPasswordRecovery}
            style={styles.cancelButton}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>

        {/* Title Area */}
        <View style={styles.titleArea}>
          <Text style={styles.title} accessibilityRole="header">
            Create new password
          </Text>
          <Text style={styles.subtitle}>
            Enter a strong new password of at least 8 characters for your account.
          </Text>
        </View>

        {/* Form Error Banner */}
        {formError ? (
          <View style={styles.errorContainer}>
            <ErrorMessage message={formError} />
          </View>
        ) : null}

        {/* Form Fields */}
        <View style={styles.form}>
          <PasswordInput
            label="New Password"
            placeholder="At least 8 characters"
            textContentType="newPassword"
            autoComplete="password-new"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (fieldErrors.password) {
                setFieldErrors((prev) => ({ ...prev, password: validatePassword(text) }));
              }
            }}
            error={fieldErrors.password}
            returnKeyType="next"
          />

          <PasswordInput
            label="Confirm New Password"
            placeholder="Re-enter your new password"
            textContentType="newPassword"
            autoComplete="password-new"
            value={confirmPassword}
            onChangeText={(text) => {
              setConfirmPassword(text);
              if (fieldErrors.confirmPassword) {
                setFieldErrors((prev) => ({
                  ...prev,
                  confirmPassword: validateConfirmPassword(password, text),
                }));
              }
            }}
            error={fieldErrors.confirmPassword}
            returnKeyType="done"
            onSubmitEditing={handleUpdatePassword}
          />

          <View style={styles.buttonSpacing}>
            <PrimaryButton
              title={isLoading ? 'Updating...' : 'Update password'}
              isLoading={isLoading}
              onPress={handleUpdatePassword}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.neutral.offWhite,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing[6],
    paddingBottom: Spacing[8],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: Spacing[4],
    marginBottom: Spacing[6],
  },
  cancelButton: {
    paddingVertical: Spacing[2],
    paddingHorizontal: Spacing[3],
  },
  cancelText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.md,
    color: Colors.neutral.gray600,
  },
  titleArea: {
    marginBottom: Spacing[6],
  },
  title: {
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.h1,
    color: Colors.neutral.charcoal,
    marginBottom: Spacing[2],
    letterSpacing: -0.3,
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: Colors.neutral.gray400,
    lineHeight: 22,
  },
  errorContainer: {
    marginBottom: Spacing[4],
  },
  form: {
    gap: Spacing[4],
  },
  buttonSpacing: {
    marginTop: Spacing[4],
  },
});
