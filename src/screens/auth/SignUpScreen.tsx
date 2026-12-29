// SignUpScreen — Real Supabase email/password registration
// Full validation → Supabase signUp → email verification routing

import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  TextInput as RNTextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../types/navigation';
import { AuthService } from '../../services/auth.service';
import { FormTextInput } from '../../components/ui/FormTextInput';
import { PasswordInput } from '../../components/ui/PasswordInput';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { SocialAuthButton } from '../../components/ui/SocialAuthButton';
import { ErrorMessage } from '../../components/ui/ErrorMessage';
import { HobbyCircleEmblem } from '../../components/brand/HobbyCircleEmblem';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignUp'>;

interface FormErrors {
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const MIN_PASSWORD_LENGTH = 8;

function validateEmail(email: string): string | undefined {
  if (!email.trim()) return 'Email is required.';
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) return 'Please enter a valid email address.';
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

export function SignUpScreen({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const passwordRef = useRef<RNTextInput>(null);
  const confirmRef = useRef<RNTextInput>(null);

  function validateAll(): FormErrors {
    return {
      email: validateEmail(email),
      password: validatePassword(password),
      confirmPassword: validateConfirmPassword(password, confirmPassword),
    };
  }

  async function handleSignUp() {
    setFormError(null);
    const errors = validateAll();
    setFieldErrors(errors);

    if (Object.values(errors).some(Boolean)) return;

    setIsLoading(true);
    try {
      const { requiresEmailConfirmation } = await AuthService.signUp({
        email: email.trim().toLowerCase(),
        password,
      });

      if (requiresEmailConfirmation) {
        navigation.navigate('EmailVerification', { email: email.trim().toLowerCase() });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setFormError(message);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setFormError(null);
    setIsLoading(true);
    try {
      await AuthService.signInWithGoogle();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google sign-in failed. Please try again.';
      setFormError(message);
    } finally {
      setIsLoading(false);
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
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              id="signup-back-btn"
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={() => navigation.goBack()}
              style={styles.backButton}
            >
              <Text style={styles.backArrow}>←</Text>
            </TouchableOpacity>

            <View style={styles.emblemContainer}>
              <HobbyCircleEmblem size={36} />
            </View>
          </View>

          {/* Title */}
          <View style={styles.titleArea}>
            <Text style={styles.title} accessibilityRole="header">
              Find your kind of people.
            </Text>
            <Text style={styles.subtitle}>
              Create your account and start exploring hobbies together.
            </Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            <ErrorMessage message={formError} />

            <FormTextInput
              id="signup-email-input"
              label="Email"
              placeholder="you@example.com"
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: validateEmail(text) }));
                }
              }}
              error={fieldErrors.email}
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />

            <PasswordInput
              ref={passwordRef}
              id="signup-password-input"
              label="Password"
              placeholder="Min. 8 characters"
              textContentType="newPassword"
              autoComplete="new-password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: validatePassword(text) }));
                }
              }}
              error={fieldErrors.password}
              hint={`At least ${MIN_PASSWORD_LENGTH} characters`}
              returnKeyType="next"
              onSubmitEditing={() => confirmRef.current?.focus()}
            />

            <PasswordInput
              ref={confirmRef}
              id="signup-confirm-password-input"
              label="Confirm password"
              placeholder="Re-enter your password"
              textContentType="newPassword"
              autoComplete="new-password"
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
              onSubmitEditing={handleSignUp}
            />

            <PrimaryButton
              id="signup-submit-btn"
              title={isLoading ? 'Creating account...' : 'Create account'}
              isLoading={isLoading}
              onPress={handleSignUp}
            />
          </View>

          {/* Legal consent note */}
          <Text style={styles.legalNotice}>
            By creating an account, you agree to our Terms of Service and Privacy Policy.
          </Text>

          {/* Divider */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Social Auth */}
          <View style={styles.socialArea}>
            <SocialAuthButton
              id="signup-google-btn"
              provider="google"
              isConfigured={true}
              onPress={handleGoogleSignIn}
            />
            {Platform.OS === 'ios' && (
              <SocialAuthButton
                id="signup-apple-btn"
                provider="apple"
                isConfigured={false}
              />
            )}
          </View>

          {/* Footer — Sign In link */}
          <TouchableOpacity
            id="signup-login-link"
            accessibilityRole="button"
            accessibilityLabel="Already have an account? Sign in"
            onPress={() => navigation.navigate('Login')}
            style={styles.footerLink}
          >
            <Text style={styles.footerText}>
              Already have an account?{' '}
              <Text style={styles.footerTextAccent}>Sign in</Text>
            </Text>
          </TouchableOpacity>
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
    paddingHorizontal: Spacing[6],
    paddingBottom: Spacing[8],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing[4],
    marginBottom: Spacing[8],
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
  emblemContainer: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoMark: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    backgroundColor: Colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoMarkText: {
    fontFamily: FontFamily.extraBold,
    fontSize: 14,
    color: Colors.neutral.white,
    letterSpacing: 0.5,
  },
  titleArea: {
    marginBottom: Spacing[8],
  },
  title: {
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.h1,
    color: Colors.neutral.charcoal,
    marginBottom: Spacing[2],
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: Colors.neutral.gray400,
    lineHeight: FontSize.base * 1.5,
  },
  form: {
    marginBottom: Spacing[3],
  },
  legalNotice: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
    textAlign: 'center',
    marginBottom: Spacing[4],
    lineHeight: 18,
    paddingHorizontal: Spacing[2],
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing[4],
    gap: Spacing[3],
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.neutral.gray200,
  },
  dividerText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray400,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  socialArea: {
    gap: Spacing[3],
    marginBottom: Spacing[6],
  },
  footerLink: {
    alignItems: 'center',
    paddingVertical: Spacing[2],
  },
  footerText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: Colors.neutral.gray400,
  },
  footerTextAccent: {
    fontFamily: FontFamily.semiBold,
    color: Colors.brand.primary,
  },
});
