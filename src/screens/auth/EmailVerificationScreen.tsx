// EmailVerificationScreen — 6-digit OTP email verification
// Allows entering code directly or resending code

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../types/navigation';
import { AuthService } from '../../services/auth.service';
import { OtpInput } from '../../components/ui/OtpInput';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { ErrorMessage } from '../../components/ui/ErrorMessage';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'EmailVerification'>;

const RESEND_COOLDOWN = 30;

export function EmailVerificationScreen({ route, navigation }: Props) {
  const { email } = route.params;
  const [otp, setOtp] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (cooldown > 0) {
      timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function handleVerify(codeToVerify?: string) {
    const token = (codeToVerify ?? otp).trim();
    if (token.length < 6) {
      setError('Please enter the full 6-digit verification code.');
      return;
    }

    setIsVerifying(true);
    setError(null);

    try {
      await AuthService.verifyEmailOtp({ email, token });
      // On success, Supabase session is established and AuthContext
      // will automatically navigate to the main app stack.
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid code. Please try again.';
      setError(message);
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0 || isResending) return;

    setIsResending(true);
    setError(null);
    setResendSuccess(false);

    try {
      await AuthService.resendVerificationEmail(email);
      setResendSuccess(true);
      setCooldown(RESEND_COOLDOWN);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to resend code.';
      setError(message);
    } finally {
      setIsResending(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardAvoider}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header with back button to correct email */}
          <View style={styles.header}>
            <TouchableOpacity
              id="verify-back-btn"
              accessibilityRole="button"
              accessibilityLabel="Change email address"
              onPress={() => navigation.goBack()}
              style={styles.backButton}
            >
              <Text style={styles.backArrow}>←</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.content}>
            <View style={styles.iconCircle}>
              <Text style={styles.iconText}>✉️</Text>
            </View>

            <Text style={styles.title} accessibilityRole="header">
              Check your inbox.
            </Text>

            <Text style={styles.subtitle}>
              We've sent a 6-digit verification code to{' '}
              <Text style={styles.emailText}>{email}</Text>. Enter it below to verify your account.
            </Text>

            <ErrorMessage message={error} />

            {resendSuccess && (
              <View style={styles.successMessage}>
                <Text style={styles.successText}>New verification code sent!</Text>
              </View>
            )}

            {/* 6-digit segmented OTP input */}
            <OtpInput
              value={otp}
              onChange={(code) => {
                setOtp(code);
                if (error) setError(null);
              }}
              onComplete={(code) => handleVerify(code)}
              error={!!error}
            />

            <View style={styles.buttonArea}>
              <PrimaryButton
                id="verify-otp-submit-btn"
                title={isVerifying ? 'Verifying email...' : 'Verify email'}
                isLoading={isVerifying}
                onPress={() => handleVerify()}
                disabled={otp.length < 6 || isVerifying}
              />

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Resend code"
                disabled={cooldown > 0 || isResending}
                onPress={handleResend}
                style={styles.resendButton}
              >
                <Text style={[styles.resendText, cooldown > 0 && styles.resendTextDisabled]}>
                  {isResending
                    ? 'Sending...'
                    : cooldown > 0
                    ? `Resend code in ${cooldown}s`
                    : "Didn't receive the code? Resend"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Back to sign in"
                onPress={() => navigation.navigate('Login')}
                style={styles.backToLoginButton}
              >
                <Text style={styles.backToLoginText}>Back to sign in</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.neutral.offWhite,
  },
  keyboardAvoider: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  header: {
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[4],
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    backgroundColor: Colors.surface.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrow: {
    fontSize: 18,
    color: Colors.neutral.charcoal,
    lineHeight: 20,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[6],
    alignItems: 'center',
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: Radii.full,
    backgroundColor: Colors.brand.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing[6],
  },
  iconText: {
    fontSize: 32,
  },
  title: {
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.h1,
    color: Colors.neutral.charcoal,
    marginBottom: Spacing[3],
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: Colors.neutral.gray400,
    lineHeight: FontSize.base * 1.5,
    textAlign: 'center',
    marginBottom: Spacing[8],
  },
  emailText: {
    fontFamily: FontFamily.semiBold,
    color: Colors.brand.primary,
  },
  buttonArea: {
    width: '100%',
    gap: Spacing[4],
  },
  successMessage: {
    backgroundColor: Colors.brand.primaryLight,
    padding: Spacing[3],
    borderRadius: Radii.md,
    width: '100%',
    marginBottom: Spacing[4],
    alignItems: 'center',
  },
  successText: {
    fontFamily: FontFamily.medium,
    color: Colors.brand.primary,
    fontSize: FontSize.sm,
  },
  resendButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing[2],
  },
  resendText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: Colors.brand.primary,
  },
  resendTextDisabled: {
    color: Colors.neutral.gray400,
  },
  backToLoginButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing[2],
  },
  backToLoginText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray400,
  },
});
