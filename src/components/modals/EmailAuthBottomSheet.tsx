// EmailAuthBottomSheet — Keyboard-safe bottom sheet for email authentication
// Slides up from the bottom of the login screen when "Continue with Email" is tapped.
// Handles: email entry → sign-in (existing account) → sign-up (new account) → email verification → forgot password
// Uses the existing AuthService and real Supabase backend.

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  Animated,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ScrollView,
  KeyboardAvoidingView,
  StyleSheet,
  Dimensions,
  Platform,
  Keyboard,
  TextInput as RNTextInput,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AuthService } from '../../services/auth.service';
import { FormTextInput } from '../../components/ui/FormTextInput';
import { PasswordInput } from '../../components/ui/PasswordInput';
import { OtpInput } from '../../components/ui/OtpInput';
import { ErrorMessage } from '../../components/ui/ErrorMessage';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../theme';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

type AuthStep = 'email' | 'signin' | 'signup' | 'verification' | 'forgot_password' | 'forgot_success';

interface EmailAuthBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  onNavigateToSignUp?: () => void;
}

const MIN_PASSWORD_LENGTH = 8;

function validateEmail(email: string): string | undefined {
  if (!email.trim()) return 'Email is required.';
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) return 'Please enter a valid email address.';
}

function validatePassword(password: string): string | undefined {
  if (!password) return 'Password is required.';
}

function validateSignUpPassword(password: string): string | undefined {
  if (!password) return 'Password is required.';
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
}

function validateConfirmPassword(password: string, confirm: string): string | undefined {
  if (!confirm) return 'Please confirm your password.';
  if (password !== confirm) return "Passwords don't match.";
}

const RESEND_COOLDOWN = 30;

export function EmailAuthBottomSheet({
  visible,
  onClose,
  onNavigateToSignUp,
}: EmailAuthBottomSheetProps) {
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  // Auth state
  const [step, setStep] = useState<AuthStep>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // OTP state
  const [otp, setOtp] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Refs
  const passwordRef = useRef<RNTextInput>(null);
  const confirmRef = useRef<RNTextInput>(null);
  const isSubmittingRef = useRef(false);
  const scrollRef = useRef<ScrollView>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  // Track keyboard appearance for dynamic sheet sizing
  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
      }
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Scroll to top on step change
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  // Cooldown timer
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (cooldown > 0) {
      timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [cooldown]);

  // Animate in/out
  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 9,
          tension: 65,
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: SCREEN_HEIGHT,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, slideAnim, backdropOpacity]);

  const handleClose = useCallback(() => {
    Keyboard.dismiss();
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: SCREEN_HEIGHT,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
      // Reset state after close animation
      setTimeout(() => {
        setStep('email');
        setPassword('');
        setConfirmPassword('');
        setEmailError(undefined);
        setPasswordError(undefined);
        setConfirmPasswordError(undefined);
        setFormError(null);
        setOtp('');
        setResendSuccess(false);
      }, 100);
    });
  }, [onClose, slideAnim, backdropOpacity]);

  // ─── Email Step ───────────────────────────────────────────────

  const handleEmailContinue = useCallback(() => {
    const error = validateEmail(email);
    setEmailError(error);
    if (error) return;
    setFormError(null);
    // Route to sign-in step (user can switch to sign-up if needed)
    setStep('signin');
    setTimeout(() => passwordRef.current?.focus(), 300);
  }, [email]);

  // ─── Sign In ─────────────────────────────────────────────────

  const handleSignIn = useCallback(async () => {
    if (isSubmittingRef.current) return;
    setFormError(null);
    const pwErr = validatePassword(password);
    setPasswordError(pwErr);
    if (pwErr) return;

    isSubmittingRef.current = true;
    setIsLoading(true);
    try {
      await AuthService.signIn({
        email: email.trim().toLowerCase(),
        password,
      });
      handleClose();
      // AuthContext detects new session automatically
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setFormError(message);
    } finally {
      setIsLoading(false);
      isSubmittingRef.current = false;
    }
  }, [email, password]);

  // ─── Sign Up ─────────────────────────────────────────────────

  const handleSignUp = useCallback(async () => {
    if (isSubmittingRef.current) return;
    setFormError(null);
    const pwErr = validateSignUpPassword(password);
    const cpErr = validateConfirmPassword(password, confirmPassword);
    setPasswordError(pwErr);
    setConfirmPasswordError(cpErr);
    if (pwErr || cpErr) return;

    isSubmittingRef.current = true;
    setIsLoading(true);
    try {
      const { requiresEmailConfirmation } = await AuthService.signUp({
        email: email.trim().toLowerCase(),
        password,
      });
      if (requiresEmailConfirmation) {
        setStep('verification');
        setOtp('');
      }
      // If no confirmation needed, AuthContext handles it
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setFormError(message);
    } finally {
      setIsLoading(false);
      isSubmittingRef.current = false;
    }
  }, [email, password, confirmPassword]);

  // ─── OTP Verification ────────────────────────────────────────

  const handleVerifyOtp = useCallback(async (codeToVerify?: string) => {
    const token = (codeToVerify ?? otp).trim();
    if (token.length < 6) {
      setFormError('Please enter the full 6-digit verification code.');
      return;
    }
    setIsVerifying(true);
    setFormError(null);
    try {
      await AuthService.verifyEmailOtp({ email, token });
      // AuthContext picks up the session
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid code. Please try again.';
      setFormError(message);
    } finally {
      setIsVerifying(false);
    }
  }, [email, otp]);

  const handleResendOtp = useCallback(async () => {
    if (cooldown > 0 || isResending) return;
    setIsResending(true);
    setFormError(null);
    setResendSuccess(false);
    try {
      await AuthService.resendVerificationEmail(email);
      setResendSuccess(true);
      setCooldown(RESEND_COOLDOWN);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to resend code.';
      setFormError(message);
    } finally {
      setIsResending(false);
    }
  }, [email, cooldown, isResending]);

  // ─── Forgot Password ─────────────────────────────────────────

  const handleForgotPassword = useCallback(async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsLoading(true);
    setFormError(null);
    try {
      await AuthService.requestPasswordReset({ email });
      setStep('forgot_success');
    } catch {
      setStep('forgot_success'); // Generic success for security
    } finally {
      setIsLoading(false);
      isSubmittingRef.current = false;
    }
  }, [email]);

  // ─── Step Navigation ──────────────────────────────────────────

  const handleBack = useCallback(() => {
    setFormError(null);
    setPasswordError(undefined);
    setConfirmPasswordError(undefined);
    switch (step) {
      case 'signin':
      case 'signup':
        setPassword('');
        setConfirmPassword('');
        setStep('email');
        break;
      case 'verification':
        setOtp('');
        setStep('signup');
        break;
      case 'forgot_password':
      case 'forgot_success':
        setStep('signin');
        break;
      default:
        handleClose();
    }
  }, [step, handleClose]);

  // ─── Step Title & Description ─────────────────────────────────

  const getStepTitle = () => {
    switch (step) {
      case 'email': return 'Continue with Email';
      case 'signin': return 'Welcome back';
      case 'signup': return 'Create your account';
      case 'verification': return 'Verify your email';
      case 'forgot_password': return 'Reset password';
      case 'forgot_success': return 'Check your email';
      default: return '';
    }
  };

  const getStepDescription = () => {
    switch (step) {
      case 'email': return 'Enter your email address to sign in or create an account.';
      case 'signin': return `Sign in as ${email}`;
      case 'signup': return `Create an account with ${email}`;
      case 'verification': return `We sent a 6-digit code to ${email}`;
      case 'forgot_password': return `We'll send a reset link to ${email}`;
      case 'forgot_success': return `If an account exists for ${email}, we've sent instructions to reset your password.`;
      default: return '';
    }
  };

  // ─── Render Step Content ──────────────────────────────────────

  const renderContent = () => {
    switch (step) {
      case 'email':
        return (
          <>
            <FormTextInput
              id="sheet-email-input"
              label="Email"
              placeholder="you@example.com"
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (emailError) setEmailError(validateEmail(text));
              }}
              error={emailError}
              returnKeyType="next"
              onSubmitEditing={handleEmailContinue}
              autoFocus
            />
            <TouchableOpacity
              id="sheet-email-continue-btn"
              accessibilityRole="button"
              accessibilityLabel="Continue"
              activeOpacity={0.88}
              onPress={handleEmailContinue}
              style={styles.primaryActionButton}
            >
              <Text style={styles.primaryActionText}>Continue</Text>
            </TouchableOpacity>

            {__DEV__ && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Demo Login"
                activeOpacity={0.88}
                onPress={async () => {
                  setIsLoading(true);
                  try {
                    await AuthService.signIn({ email: 'arjun@hobbicircle.com', password: 'Campus123!' });
                    handleClose();
                  } catch (e: any) {
                    setFormError(e.message || 'Demo sign-in failed');
                  } finally {
                    setIsLoading(false);
                  }
                }}
                style={[
                  styles.primaryActionButton,
                  {
                    marginTop: 10,
                    backgroundColor: '#1E2430',
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.16)',
                  },
                ]}
              >
                <Text style={styles.primaryActionText}>Demo Quick Sign In</Text>
              </TouchableOpacity>
            )}

            <View style={styles.switchRow}>
              <Text style={styles.switchPrompt}>New to FORAY? </Text>
              <TouchableOpacity
                onPress={() => {
                  if (onNavigateToSignUp) {
                    handleClose();
                    setTimeout(() => onNavigateToSignUp(), 260);
                  } else {
                    setFormError(null);
                    setStep('signup');
                  }
                }}
              >
                <Text style={styles.switchLink}>Create account</Text>
              </TouchableOpacity>
            </View>
          </>
        );

      case 'signin':
        return (
          <>
            <View style={styles.emailDisplayRow}>
              <Ionicons name="mail-outline" size={16} color={Colors.neutral.gray500} />
              <Text style={styles.emailDisplayText} numberOfLines={1}>{email}</Text>
              <TouchableOpacity onPress={() => { setFormError(null); setStep('email'); }}>
                <Text style={styles.changeEmailText}>Change</Text>
              </TouchableOpacity>
            </View>

            <PasswordInput
              ref={passwordRef}
              id="sheet-password-input"
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (passwordError) setPasswordError(undefined);
              }}
              error={passwordError}
              returnKeyType="done"
              onSubmitEditing={handleSignIn}
            />

            <View style={styles.forgotRow}>
              <TouchableOpacity
                onPress={() => { setFormError(null); setStep('forgot_password'); }}
                activeOpacity={0.7}
              >
                <Text style={styles.forgotText}>Forgot password?</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              id="sheet-signin-btn"
              accessibilityRole="button"
              accessibilityLabel="Sign In"
              activeOpacity={0.88}
              onPress={handleSignIn}
              disabled={isLoading}
              style={[styles.primaryActionButton, isLoading && styles.primaryActionDisabled]}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryActionText}>Sign In</Text>
              )}
            </TouchableOpacity>

            <View style={styles.switchRow}>
              <Text style={styles.switchPrompt}>Don't have an account? </Text>
              <TouchableOpacity
                onPress={() => {
                  if (onNavigateToSignUp) {
                    handleClose();
                    setTimeout(() => onNavigateToSignUp(), 260);
                  } else {
                    setFormError(null);
                    setPassword('');
                    setStep('signup');
                  }
                }}
              >
                <Text style={styles.switchLink}>Sign up</Text>
              </TouchableOpacity>
            </View>
          </>
        );

      case 'signup':
        return (
          <>
            <View style={styles.emailDisplayRow}>
              <Ionicons name="mail-outline" size={16} color={Colors.neutral.gray500} />
              <Text style={styles.emailDisplayText} numberOfLines={1}>{email}</Text>
              <TouchableOpacity onPress={() => { setFormError(null); setStep('email'); }}>
                <Text style={styles.changeEmailText}>Change</Text>
              </TouchableOpacity>
            </View>

            <PasswordInput
              ref={passwordRef}
              id="sheet-signup-password-input"
              label="Password"
              placeholder="Min. 8 characters"
              textContentType="newPassword"
              autoComplete="new-password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (passwordError) setPasswordError(validateSignUpPassword(text));
              }}
              error={passwordError}
              hint={`At least ${MIN_PASSWORD_LENGTH} characters`}
              returnKeyType="next"
              onSubmitEditing={() => confirmRef.current?.focus()}
            />

            <PasswordInput
              ref={confirmRef}
              id="sheet-signup-confirm-input"
              label="Confirm password"
              placeholder="Re-enter your password"
              textContentType="newPassword"
              autoComplete="new-password"
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                if (confirmPasswordError) setConfirmPasswordError(validateConfirmPassword(password, text));
              }}
              error={confirmPasswordError}
              returnKeyType="done"
              onSubmitEditing={handleSignUp}
            />

            <TouchableOpacity
              id="sheet-signup-btn"
              accessibilityRole="button"
              accessibilityLabel="Create account"
              activeOpacity={0.88}
              onPress={handleSignUp}
              disabled={isLoading}
              style={[styles.primaryActionButton, isLoading && styles.primaryActionDisabled]}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryActionText}>Create account</Text>
              )}
            </TouchableOpacity>

            <View style={styles.switchRow}>
              <Text style={styles.switchPrompt}>Already have an account? </Text>
              <TouchableOpacity onPress={() => { setFormError(null); setPassword(''); setStep('signin'); }}>
                <Text style={styles.switchLink}>Sign in</Text>
              </TouchableOpacity>
            </View>
          </>
        );

      case 'verification':
        return (
          <>
            {resendSuccess && (
              <View style={styles.successBanner}>
                <Text style={styles.successText}>New verification code sent!</Text>
              </View>
            )}

            <OtpInput
              value={otp}
              onChange={(code) => {
                setOtp(code);
                if (formError) setFormError(null);
              }}
              onComplete={(code) => handleVerifyOtp(code)}
              error={!!formError}
            />

            <TouchableOpacity
              id="sheet-verify-btn"
              accessibilityRole="button"
              accessibilityLabel="Verify code"
              activeOpacity={0.88}
              onPress={() => handleVerifyOtp()}
              disabled={otp.length < 6 || isVerifying}
              style={[styles.primaryActionButton, (otp.length < 6 || isVerifying) && styles.primaryActionDisabled]}
            >
              {isVerifying ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryActionText}>Verify code</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Resend code"
              disabled={cooldown > 0 || isResending}
              onPress={handleResendOtp}
              style={styles.linkButton}
            >
              <Text style={[styles.linkText, cooldown > 0 && styles.linkTextDisabled]}>
                {isResending
                  ? 'Sending...'
                  : cooldown > 0
                  ? `Resend code in ${cooldown}s`
                  : "Didn't receive the code? Resend"}
              </Text>
            </TouchableOpacity>
          </>
        );

      case 'forgot_password':
        return (
          <>
            <View style={styles.emailDisplayRow}>
              <Ionicons name="mail-outline" size={16} color={Colors.neutral.gray500} />
              <Text style={styles.emailDisplayText} numberOfLines={1}>{email}</Text>
            </View>

            <TouchableOpacity
              id="sheet-reset-btn"
              accessibilityRole="button"
              accessibilityLabel="Send reset link"
              activeOpacity={0.88}
              onPress={handleForgotPassword}
              disabled={isLoading}
              style={[styles.primaryActionButton, isLoading && styles.primaryActionDisabled]}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryActionText}>Send reset link</Text>
              )}
            </TouchableOpacity>
          </>
        );

      case 'forgot_success':
        return (
          <>
            <View style={styles.successIcon}>
              <Text style={styles.successIconText}>✉️</Text>
            </View>

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Return to sign in"
              activeOpacity={0.88}
              onPress={() => { setFormError(null); setStep('signin'); }}
              style={styles.primaryActionButton}
            >
              <Text style={styles.primaryActionText}>Return to sign in</Text>
            </TouchableOpacity>
          </>
        );
    }
  };

  if (!visible) return null;

  const maxSheetHeight = SCREEN_HEIGHT - (Platform.OS === 'ios' ? keyboardHeight : 0) - insets.top - 24;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      {/* Backdrop */}
      <TouchableWithoutFeedback onPress={handleClose}>
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]} />
      </TouchableWithoutFeedback>

      {/* Bottom Sheet */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardAvoid}
        keyboardVerticalOffset={0}
        pointerEvents="box-none"
      >
        <Animated.View
          style={[
            styles.sheet,
            {
              maxHeight: Math.min(SCREEN_HEIGHT * 0.9, maxSheetHeight),
              paddingBottom: Math.max(insets.bottom, 16),
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          {/* Handle bar */}
          <View style={styles.handleBar} />

          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              onPress={step === 'email' ? handleClose : handleBack}
              style={styles.headerBackBtn}
              accessibilityRole="button"
              accessibilityLabel={step === 'email' ? 'Close' : 'Back'}
            >
              <Ionicons
                name={step === 'email' ? 'close' : 'arrow-back'}
                size={22}
                color={Colors.neutral.charcoal}
              />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>{getStepTitle()}</Text>
            <View style={styles.headerSpacer} />
          </View>

          {/* Scrollable content */}
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* Step description */}
            <Text style={styles.stepDescription}>{getStepDescription()}</Text>

            {/* Error */}
            {formError && (
              <View style={styles.errorWrapper}>
                <ErrorMessage message={formError} />
              </View>
            )}

            {/* Step content */}
            {renderContent()}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  keyboardAvoid: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#12141C',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: '#1E2330',
    maxHeight: SCREEN_HEIGHT * 0.88,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  handleBar: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.neutral.gray300,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing[5],
    paddingVertical: Spacing[3],
  },
  headerBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.neutral.gray100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: Colors.neutral.charcoal,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  headerSpacer: {
    width: 36,
  },
  scrollContent: {
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[1],
    paddingBottom: Spacing[4],
  },
  stepDescription: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: Colors.neutral.gray500,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: Spacing[5],
  },
  errorWrapper: {
    marginBottom: Spacing[3],
  },

  // Email display chip
  emailDisplayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.neutral.gray50,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2],
    marginBottom: Spacing[4],
    gap: 8,
  },
  emailDisplayText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Colors.neutral.charcoal,
  },
  changeEmailText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#F5F7FA',
  },

  // Primary action button
  primaryActionButton: {
    height: 52,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing[1],
    shadowColor: '#08090C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  primaryActionDisabled: {
    opacity: 0.6,
    shadowOpacity: 0,
    elevation: 0,
  },
  primaryActionText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#F5F7FA',
    letterSpacing: 0.1,
  },

  // Forgot password
  forgotRow: {
    alignItems: 'flex-end',
    marginBottom: Spacing[3],
    marginTop: -Spacing[2],
  },
  forgotText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#94A3B8',
  },

  // Switch row (sign in ↔ sign up)
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: Spacing[4],
    paddingBottom: Spacing[2],
  },
  switchPrompt: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: Colors.neutral.gray500,
  },
  switchLink: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
    color: '#F5F7FA',
  },

  // Success state
  successBanner: {
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    padding: Spacing[3],
    borderRadius: Radii.md,
    marginBottom: Spacing[3],
    alignItems: 'center',
  },
  successText: {
    fontFamily: FontFamily.medium,
    color: '#F5F7FA',
    fontSize: 14,
  },
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#252A33',
    borderWidth: 1,
    borderColor: '#303A49',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: Spacing[5],
  },
  successIconText: {
    fontSize: 28,
  },

  // Link button
  linkButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing[3],
  },
  linkText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: '#F5F7FA',
  },
  linkTextDisabled: {
    color: Colors.neutral.gray400,
  },
});
