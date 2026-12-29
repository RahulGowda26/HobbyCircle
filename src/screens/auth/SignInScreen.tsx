// SignInScreen — Premium minimal sign-in screen for FORAY
// Pure jet-black (#000000), dark charcoal surfaces, white typography, neutral grey secondary.
// Keyboard-safe scrolling with auto-scroll and field switching.

import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, TextInput, Keyboard } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../types/navigation';
import { AuthService } from '../../services/auth.service';
import {
  AuthScreenContainer,
  AuthHeader,
  AuthTextInput,
  AuthButton,
  AuthErrorMessage,
} from '../../components/auth';
import { FontFamily } from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, any>;

export function SignInScreen({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const passwordRef = useRef<TextInput>(null);
  const isSubmittingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const validateEmail = (mail: string): string | null => {
    const trimmed = mail.trim();
    if (!trimmed) return 'Email address is required.';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) return 'Please enter a valid email address.';
    return null;
  };

  const validatePassword = (pass: string): string | null => {
    if (!pass) return 'Password is required.';
    return null;
  };

  const handleSignIn = async () => {
    if (isSubmittingRef.current) return;
    Keyboard.dismiss();
    setFormError(null);

    const mailErr = validateEmail(email);
    setEmailError(mailErr);

    const passErr = validatePassword(password);
    setPasswordError(passErr);

    if (mailErr || passErr) return;

    isSubmittingRef.current = true;
    setIsLoading(true);

    let signedIn = false;
    try {
      await AuthService.signIn({
        email: email.trim().toLowerCase(),
        password,
      });
      signedIn = true;
      // AuthContext detects new session automatically via Supabase listener and switches stacks
    } catch (err: any) {
      const message = err instanceof Error ? err.message : 'Sign in failed. Please try again.';
      if (isMountedRef.current) {
        setFormError(message);
      }
    } finally {
      if (!signedIn && isMountedRef.current) {
        setIsLoading(false);
        isSubmittingRef.current = false;
      }
    }
  };

  return (
    <AuthScreenContainer>
      {/* Top Header with Back & FORAY Wordmark */}
      <AuthHeader
        onBack={() => navigation.goBack()}
        showBack={navigation.canGoBack()}
      />

      {/* Screen Title & Subtitle */}
      <View style={styles.titleArea}>
        <Text style={styles.heading} accessibilityRole="header">
          Welcome back
        </Text>
        <Text style={styles.supportingText}>
          Sign in to your FORAY account.
        </Text>
      </View>

      {/* Error Message Banner */}
      <AuthErrorMessage message={formError} />

      {/* Input Fields */}
      <View style={styles.fieldsContainer}>
        <AuthTextInput
          label="Email address"
          placeholder="alex@example.com"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            if (emailError) setEmailError(null);
            if (formError) setFormError(null);
          }}
          error={emailError}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isLoading}
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />

        <AuthTextInput
          ref={passwordRef}
          label="Password"
          placeholder="Enter your password"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            if (passwordError) setPasswordError(null);
            if (formError) setFormError(null);
          }}
          error={passwordError}
          isPassword
          editable={!isLoading}
          returnKeyType="done"
          onSubmitEditing={handleSignIn}
        />

        {/* Forgot Password Link */}
        <View style={styles.forgotRow}>
          <TouchableOpacity
            onPress={() => navigation.navigate('ForgotPassword')}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            disabled={isLoading}
          >
            <Text style={styles.forgotText}>Forgot password?</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Action Button */}
      <View style={styles.actionContainer}>
        <AuthButton
          title="Sign In"
          onPress={handleSignIn}
          isLoading={isLoading}
          disabled={isLoading}
        />

        {/* Bottom Link: Don't have an account? Sign up. */}
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Don't have an account? </Text>
          <TouchableOpacity
            onPress={() => (navigation as any).navigate('PersonalDetails')}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            disabled={isLoading}
          >
            <Text style={styles.footerLink}>Sign up</Text>
          </TouchableOpacity>
        </View>
      </View>
    </AuthScreenContainer>
  );
}

const styles = StyleSheet.create({
  titleArea: {
    marginBottom: 20,
  },
  heading: {
    fontFamily: FontFamily.bold,
    fontSize: 28,
    color: '#FFFFFF',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  supportingText: {
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: '#9CA3AF',
    lineHeight: 22,
  },
  fieldsContainer: {
    marginTop: 8,
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: -8,
    marginBottom: 16,
  },
  forgotText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#9CA3AF',
  },
  actionContainer: {
    marginTop: 16,
    marginBottom: 16,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  footerText: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#9CA3AF',
  },
  footerLink: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
    textDecorationLine: 'underline',
  },
});
