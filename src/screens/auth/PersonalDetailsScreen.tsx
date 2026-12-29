// PersonalDetailsScreen — Redesigned premium minimal registration screen for FORAY
// Pure jet-black (#000000), dark charcoal surfaces, white typography, neutral grey secondary.
// Keyboard-aware scrolling with auto-scroll and field switching.

import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Platform,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../types/navigation';
import { useAuth } from '../../hooks/useAuth';
import { AuthService } from '../../services/auth.service';
import { ProfileService } from '../../services/profile.service';
import {
  AuthScreenContainer,
  AuthHeader,
  AuthTextInput,
  AuthDateInput,
  AuthButton,
  AuthPhotoPicker,
  AuthErrorMessage,
} from '../../components/auth';
import { FontFamily } from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, any>;

const MIN_PASSWORD_LENGTH = 8;

export function PersonalDetailsScreen({ navigation, route }: Props) {
  const { user } = useAuth();

  // Determine if user is already authenticated (e.g. OAuth)
  const isAlreadyAuthenticated = Boolean(user?.id);
  const initialEmail = route.params?.email || user?.email || '';

  // Form states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [dob, setDob] = useState('');
  const [isDobValid, setIsDobValid] = useState(false);
  const [dobError, setDobError] = useState<string | null>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Avatar state
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [avatarBase64, setAvatarBase64] = useState<string | undefined>(undefined);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // Field validation error states
  const [fullNameError, setFullNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);

  // Refs for seamless keyboard progression
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmPasswordRef = useRef<TextInput>(null);

  // Load existing profile details if authenticated
  useEffect(() => {
    if (user?.id) {
      ProfileService.getProfile(user.id)
        .then((profile) => {
          if (profile) {
            if (profile.first_name) setFullName(profile.first_name);
            if (profile.date_of_birth) {
              setDob(profile.date_of_birth);
              setIsDobValid(true);
            }
            if (profile.avatar_url) setAvatarUri(profile.avatar_url);
          }
        })
        .catch((err) => {
          console.warn('[PersonalDetailsScreen] Error loading profile:', err);
        });
    }
  }, [user?.id]);

  // Validation functions
  const validateFullName = (name: string): string | null => {
    const trimmed = name.trim();
    if (!trimmed) return 'Full name is required.';
    if (trimmed.length < 2) return 'Please enter at least 2 characters.';
    return null;
  };

  const validateEmail = (mail: string): string | null => {
    const trimmed = mail.trim();
    if (!trimmed) return 'Email address is required.';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) return 'Please enter a valid email address.';
    return null;
  };

  const validatePassword = (pass: string): string | null => {
    if (!pass) return 'Password is required.';
    if (pass.length < MIN_PASSWORD_LENGTH) {
      return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    return null;
  };

  const validateConfirmPassword = (pass: string, confirm: string): string | null => {
    if (!confirm) return 'Please confirm your password.';
    if (pass !== confirm) return 'Passwords do not match.';
    return null;
  };

  const handleDobChange = (dateStr: string, isValid: boolean, errorMsg?: string) => {
    setDob(dateStr);
    setIsDobValid(isValid);
    setDobError(errorMsg || null);
    if (formError) setFormError(null);
  };

  const handlePhotoSelected = (uri: string, base64?: string) => {
    setAvatarUri(uri);
    setAvatarBase64(base64);
  };

  const handlePhotoRemoved = () => {
    setAvatarUri(null);
    setAvatarBase64(undefined);
  };

  // Submit Handler
  const handleContinue = async () => {
    setFormError(null);

    // Validate Full Name
    const nameErr = validateFullName(fullName);
    setFullNameError(nameErr);

    // Validate Email (if not already authenticated)
    let mailErr: string | null = null;
    if (!isAlreadyAuthenticated) {
      mailErr = validateEmail(email);
      setEmailError(mailErr);
    }

    // Validate DOB
    if (!isDobValid || !dob) {
      const err = dobError || 'Please enter a valid date of birth (must be 18+).';
      setDobError(err);
      return;
    }

    // Validate Password (if not already authenticated)
    let passErr: string | null = null;
    let confirmErr: string | null = null;
    if (!isAlreadyAuthenticated) {
      passErr = validatePassword(password);
      setPasswordError(passErr);

      confirmErr = validateConfirmPassword(password, confirmPassword);
      setConfirmPasswordError(confirmErr);
    }

    if (nameErr || mailErr || passErr || confirmErr) {
      return;
    }

    setIsLoading(true);

    try {
      if (isAlreadyAuthenticated && user?.id) {
        // User is already authenticated (e.g. OAuth) — save profile directly
        let finalAvatarUrl: string | undefined = avatarUri?.startsWith('http') ? avatarUri : undefined;
        if (avatarUri && (avatarUri.startsWith('file://') || avatarUri.startsWith('content://'))) {
          try {
            setIsUploadingPhoto(true);
            finalAvatarUrl = await ProfileService.uploadAvatar(user.id, avatarUri, avatarBase64);
          } catch (uploadErr: any) {
            throw new Error(uploadErr?.message || 'Failed to upload profile photo. Please try again.');
          } finally {
            setIsUploadingPhoto(false);
          }
        }

        await ProfileService.upsertProfile(user.id, {
          first_name: fullName.trim(),
          date_of_birth: dob,
          avatar_url: finalAvatarUrl,
        });

        // Feedback
        navigation.goBack();
      } else {
        // New Registration with Email & Password
        const trimmedEmail = email.trim().toLowerCase();
        const { requiresEmailConfirmation } = await AuthService.signUp({
          email: trimmedEmail,
          password,
          fullName: fullName.trim(),
          dob,
        });

        if (requiresEmailConfirmation) {
          navigation.navigate('EmailVerification', { email: trimmedEmail });
        }
      }
    } catch (err: any) {
      const message = err instanceof Error ? err.message : 'Registration failed. Please try again.';
      setFormError(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthScreenContainer>
      {/* Top Navigation & FORAY Wordmark */}
      <AuthHeader
        onBack={() => navigation.goBack()}
        showBack={navigation.canGoBack()}
        step={1}
        totalSteps={1}
      />

      {/* Screen Title & Supporting Text */}
      <View style={styles.titleArea}>
        <Text style={styles.heading} accessibilityRole="header">
          Let's get started
        </Text>
        <Text style={styles.supportingText}>
          Tell us a little about yourself.
        </Text>
      </View>

      {/* Form Error Banner */}
      <AuthErrorMessage message={formError} />

      {/* Profile Photo Uploader */}
      <AuthPhotoPicker
        avatarUri={avatarUri}
        onPhotoSelected={handlePhotoSelected}
        onPhotoRemoved={handlePhotoRemoved}
        isUploading={isUploadingPhoto}
      />

      {/* Personal Information Fields */}
      <View style={styles.fieldsContainer}>
        {/* 1. Full Name */}
        <AuthTextInput
          label="Full name"
          placeholder="e.g. Alex Morgan"
          value={fullName}
          onChangeText={(text) => {
            setFullName(text);
            if (fullNameError) setFullNameError(null);
          }}
          error={fullNameError}
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType={isAlreadyAuthenticated ? 'done' : 'next'}
          onSubmitEditing={() => {
            if (!isAlreadyAuthenticated) {
              emailRef.current?.focus();
            }
          }}
        />

        {/* 2. Email Address (hidden or disabled if already authenticated) */}
        {!isAlreadyAuthenticated ? (
          <AuthTextInput
            ref={emailRef}
            label="Email address"
            placeholder="alex@example.com"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (emailError) setEmailError(null);
            }}
            error={emailError}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
        ) : null}

        {/* 3. Date of Birth (Mandatory 18+) */}
        <AuthDateInput
          label="Date of birth"
          initialValue={dob}
          onChangeDate={handleDobChange}
          error={dobError}
        />

        {/* 4. Password & Confirm Password (only for email signup) */}
        {!isAlreadyAuthenticated ? (
          <>
            <AuthTextInput
              ref={passwordRef}
              label="Password"
              placeholder="At least 8 characters"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (passwordError) setPasswordError(null);
              }}
              error={passwordError}
              isPassword
              returnKeyType="next"
              onSubmitEditing={() => confirmPasswordRef.current?.focus()}
            />

            <AuthTextInput
              ref={confirmPasswordRef}
              label="Confirm password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                if (confirmPasswordError) setConfirmPasswordError(null);
              }}
              error={confirmPasswordError}
              isPassword
              returnKeyType="done"
              onSubmitEditing={handleContinue}
            />
          </>
        ) : null}
      </View>

      {/* Primary Action Button */}
      <View style={styles.actionContainer}>
        <AuthButton
          title="Continue"
          onPress={handleContinue}
          isLoading={isLoading}
          disabled={isLoading}
        />

        {/* Bottom Link: Existing account? Sign in. */}
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Existing account? </Text>
          <TouchableOpacity
            onPress={() => (navigation as any).navigate('SignIn')}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.footerLink}>Sign in</Text>
          </TouchableOpacity>
        </View>
      </View>
    </AuthScreenContainer>
  );
}

const styles = StyleSheet.create({
  titleArea: {
    marginBottom: 16,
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
    marginTop: 6,
  },
  actionContainer: {
    marginTop: 20,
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
