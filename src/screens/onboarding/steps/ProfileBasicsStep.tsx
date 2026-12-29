// ProfileBasicsStep (Step 2) — "First, the basics."
// FORAY Design: Deep near-black background, charcoal inputs, neon-lime accents.
// Profile photo uploader, validated display name, live 8-state username availability check,
// bio with live character counter, age-verified DOB, and keyboard-aware scrolling.

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import { OnboardingBottomAction } from '../../../components/ui/OnboardingBottomAction';
import { KeyboardAwareContainer, useKeyboardAware } from '../../../components/ui/KeyboardAwareContainer';
import { InlineErrorState } from '../../../components/ui/InlineErrorState';
import { AppAlert } from '../../../components/ui';
import { ProfileService } from '../../../services/profile.service';
import type { ProfileRow } from '../../../types/database';

interface ProfileBasicsStepProps {
  userId: string;
  initialProfile: ProfileRow | null;
  onSave: (data: {
    firstName: string;
    username: string;
    bio: string;
    dateOfBirth: string;
    avatarUrl: string | null;
  }) => Promise<void>;
  isLoading: boolean;
}

type UsernameStatus =
  | 'empty'
  | 'typing'
  | 'checking'
  | 'available'
  | 'taken'
  | 'invalid'
  | 'network_error'
  | 'own_username';

export function ProfileBasicsStep({
  userId,
  initialProfile,
  onSave,
  isLoading,
}: ProfileBasicsStepProps) {
  // ─── Profile Photo State ───────────────────────────────────────────────────
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialProfile?.avatar_url ?? null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // ─── Display Name State ────────────────────────────────────────────────────
  const [displayName, setDisplayName] = useState(initialProfile?.first_name ?? '');

  // ─── Username State & 8-State Handling ─────────────────────────────────────
  const initialUsername = initialProfile?.username ? initialProfile.username.replace(/^@/, '') : '';
  const [username, setUsername] = useState(initialUsername);
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>(
    initialUsername ? 'own_username' : 'empty'
  );
  const [usernameMessage, setUsernameMessage] = useState<string | null>(
    initialUsername ? `@${initialUsername} is your current username` : null
  );

  // ─── Bio State ─────────────────────────────────────────────────────────────
  const [bio, setBio] = useState(initialProfile?.bio ?? '');

  // ─── Date of Birth State ───────────────────────────────────────────────────
  const initialDob = initialProfile?.date_of_birth ? new Date(initialProfile.date_of_birth) : null;
  const [day, setDay] = useState(initialDob ? String(initialDob.getUTCDate()).padStart(2, '0') : '');
  const [month, setMonth] = useState(initialDob ? String(initialDob.getUTCMonth() + 1).padStart(2, '0') : '');
  const [year, setYear] = useState(initialDob ? String(initialDob.getUTCFullYear()) : '');

  // Layout refs for keyboard scroll
  const { registerInputFocus } = useKeyboardAware();
  const formCardLayoutY = useRef<number>(0);
  const displayNameLayoutY = useRef<number>(200);
  const usernameLayoutY = useRef<number>(280);
  const bioLayoutY = useRef<number>(360);
  const dobLayoutY = useRef<number>(480);

  const monthRef = useRef<TextInput>(null);
  const yearRef = useRef<TextInput>(null);
  const usernameRef = useRef<TextInput>(null);
  const bioRef = useRef<TextInput>(null);

  const [formError, setFormError] = useState<string | null>(null);

  // ─── Real-time Username Verification ───────────────────────────────────────
  const checkUsername = useCallback(
    async (rawName: string) => {
      const raw = rawName.trim().toLowerCase();
      if (!raw) {
        setUsernameStatus('empty');
        setUsernameMessage(null);
        return;
      }

      // Check if it's user's current saved username
      if (initialUsername && raw === initialUsername.toLowerCase()) {
        setUsernameStatus('own_username');
        setUsernameMessage(`@${raw} is your current username`);
        return;
      }

      const val = ProfileService.validateUsername(raw);
      if (!val.valid) {
        setUsernameStatus('invalid');
        setUsernameMessage(val.error || 'Letters, numbers, underscores (3–30 chars)');
        return;
      }

      setUsernameStatus('checking');
      setUsernameMessage('Checking availability...');

      try {
        const result = await ProfileService.checkUsernameAvailability(raw, userId);

        if (result.status === 'network_error') {
          setUsernameStatus('network_error');
          setUsernameMessage("You're having trouble connecting. Tap retry.");
          return;
        }

        if (result.available) {
          setUsernameStatus('available');
          setUsernameMessage(`@${result.normalized} is available`);
        } else {
          setUsernameStatus('taken');
          setUsernameMessage(result.error || `@${result.normalized} is already taken`);
        }
      } catch (err: any) {
        console.warn('[ProfileBasicsStep] checkUsername error:', err);
        setUsernameStatus('network_error');
        setUsernameMessage("You're having trouble connecting. Tap retry.");
      }
    },
    [userId, initialUsername]
  );

  useEffect(() => {
    const raw = username.trim().toLowerCase();
    if (!raw) {
      setUsernameStatus('empty');
      setUsernameMessage(null);
      return;
    }

    setUsernameStatus('typing');

    const timer = setTimeout(() => {
      checkUsername(raw);
    }, 400);

    return () => clearTimeout(timer);
  }, [username, checkUsername]);

  // ─── Photo Upload Handlers ─────────────────────────────────────────────────
  const handlePickPhoto = async () => {
    setFormError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        AppAlert.alert(
          'Photo Library Access',
          'Please grant access to your photo library in settings to select a profile picture.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        setIsUploadingPhoto(true);
        const uploadedUrl = await ProfileService.uploadAvatar(userId, asset.uri, asset.base64);
        setAvatarUrl(uploadedUrl);
      }
    } catch (err: any) {
      console.warn('[ProfileBasicsStep] Avatar upload failed:', err);
      setFormError(err?.message ?? 'Could not upload profile picture. Please try again.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleTakePhoto = async () => {
    setFormError(null);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        AppAlert.alert(
          'Camera Access',
          'Please allow camera permissions in settings to take a profile picture.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        setIsUploadingPhoto(true);
        const uploadedUrl = await ProfileService.uploadAvatar(userId, asset.uri, asset.base64);
        setAvatarUrl(uploadedUrl);
      }
    } catch (err: any) {
      setFormError(err?.message ?? 'Could not capture photo. Please try again.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  // ─── Validation & Submission ───────────────────────────────────────────────
  const handleContinue = async () => {
    setFormError(null);

    const trimmedName = displayName.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setFormError('Please enter your full name (at least 2 characters).');
      return;
    }

    const trimmedUsername = username.trim().toLowerCase();
    if (!trimmedUsername) {
      setFormError('Please choose a username.');
      return;
    }

    if (usernameStatus === 'checking') {
      setFormError('Please wait while we check your username availability.');
      return;
    }

    if (usernameStatus === 'taken' || usernameStatus === 'invalid') {
      setFormError('Please choose a valid and available username.');
      return;
    }

    if (usernameStatus === 'network_error') {
      setFormError("You're having trouble connecting. Check your internet connection.");
      return;
    }

    // DOB Validation (18+)
    const d = parseInt(day, 10);
    const m = parseInt(month, 10);
    const y = parseInt(year, 10);

    if (!day || !month || !year || isNaN(d) || isNaN(m) || isNaN(y)) {
      setFormError('Please enter a valid date of birth (Day, Month, Year).');
      return;
    }

    if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1920 || y > new Date().getFullYear()) {
      setFormError('Please enter a valid calendar date.');
      return;
    }

    const birthDate = new Date(Date.UTC(y, m - 1, d));
    const now = new Date();
    const ageDiffMs = now.getTime() - birthDate.getTime();
    const ageDate = new Date(ageDiffMs);
    const age = Math.abs(ageDate.getUTCFullYear() - 1970);

    if (age < 18) {
      setFormError('FORAY is an 18+ community. You must be at least 18 years old to join.');
      return;
    }

    const formattedDob = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

    try {
      await onSave({
        firstName: trimmedName,
        username: trimmedUsername,
        bio: bio.trim(),
        dateOfBirth: formattedDob,
        avatarUrl,
      });
    } catch (err: any) {
      setFormError(err?.message ?? 'Failed to save profile. Please try again.');
    }
  };

  // Render username helper indicator
  const renderUsernameIndicator = () => {
    switch (usernameStatus) {
      case 'empty':
        return (
          <Text style={styles.helperText}>
            Letters, numbers, underscores (3–30 characters)
          </Text>
        );
      case 'typing':
        return (
          <View style={styles.statusRow}>
            <Text style={styles.helperText}>Typing...</Text>
          </View>
        );
      case 'checking':
        return (
          <View style={styles.statusRow}>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={[styles.statusText, { color: '#94A3B8', marginLeft: 6 }]}>
              Checking availability...
            </Text>
          </View>
        );
      case 'available':
      case 'own_username':
        return (
          <View style={styles.statusRow}>
            <Ionicons name="checkmark-circle" size={16} color="#9CA3AF" />
            <Text style={[styles.statusText, { color: '#9CA3AF', marginLeft: 6 }]}>
              {usernameMessage}
            </Text>
          </View>
        );
      case 'taken':
      case 'invalid':
        return (
          <View style={styles.statusRow}>
            <Ionicons name="close-circle" size={16} color="#EF4444" />
            <Text style={[styles.statusText, { color: '#EF4444', marginLeft: 6 }]}>
              {usernameMessage}
            </Text>
          </View>
        );
      case 'network_error':
        return (
          <View style={styles.networkErrorRow}>
            <Ionicons name="cloud-offline" size={15} color="#F59E0B" />
            <Text style={[styles.statusText, { color: '#F59E0B', marginLeft: 6, flex: 1 }]}>
              {usernameMessage}
            </Text>
            <TouchableOpacity
              onPress={() => checkUsername(username)}
              style={styles.retryChip}
              activeOpacity={0.7}
            >
              <Text style={styles.retryChipText}>Retry</Text>
            </TouchableOpacity>
          </View>
        );
    }
  };

  return (
    <KeyboardAwareContainer
      contentContainerStyle={styles.scrollContent}
      footer={
        <OnboardingBottomAction
          primaryTitle="Continue"
          onPrimaryPress={handleContinue}
          isLoading={isLoading}
          disabled={
            isUploadingPhoto ||
            !displayName.trim() ||
            usernameStatus === 'taken' ||
            usernameStatus === 'invalid'
          }
        />
      }
    >
      {/* Heading */}
      <View style={styles.headingArea}>
        <Text style={styles.title} accessibilityRole="header">
          First, the basics.
        </Text>
        <Text style={styles.subtitle}>
          Tell us about yourself to set up your FORAY profile.
        </Text>
      </View>

      <InlineErrorState
        error={formError}
        onRetry={formError?.includes('connecting') ? handleContinue : undefined}
      />

      {/* Profile Photo Component */}
      <View style={styles.photoSection}>
        <TouchableOpacity
          onPress={handlePickPhoto}
          style={styles.avatarWrapper}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Change profile picture"
          disabled={isUploadingPhoto}
        >
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="person" size={44} color="#64748B" />
            </View>
          )}

          {isUploadingPhoto ? (
            <View style={styles.uploadingOverlay}>
              <ActivityIndicator size="small" color="#FFFFFF" />
            </View>
          ) : (
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={15} color="#000000" />
            </View>
          )}
        </TouchableOpacity>

        <View style={styles.photoActions}>
          <TouchableOpacity
            onPress={handlePickPhoto}
            style={styles.photoTextBtn}
            disabled={isUploadingPhoto}
          >
            <Text style={styles.photoBtnText}>
              {avatarUrl ? 'Change photo' : 'Add a photo'}
            </Text>
          </TouchableOpacity>
          <Text style={styles.photoOptional}>Optional</Text>
        </View>
      </View>

      {/* Form Fields */}
      <View
        style={styles.formCard}
        onLayout={(e) => {
          formCardLayoutY.current = e.nativeEvent.layout.y;
        }}
      >
        {/* Display Name */}
        <View
          style={styles.fieldGroup}
          onLayout={(e) => {
            displayNameLayoutY.current = e.nativeEvent.layout.y;
          }}
        >
          <Text style={styles.label}>
            Display Name <Text style={styles.requiredStar}>*</Text>
          </Text>
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. Rahul Gowda"
              placeholderTextColor="#64748B"
              value={displayName}
              onChangeText={(text) => {
                setDisplayName(text);
                if (formError) setFormError(null);
              }}
              onFocus={() => registerInputFocus(formCardLayoutY.current + displayNameLayoutY.current)}
              returnKeyType="next"
              onSubmitEditing={() => usernameRef.current?.focus()}
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={50}
            />
          </View>
        </View>

        {/* Username */}
        <View
          style={styles.fieldGroup}
          onLayout={(e) => {
            usernameLayoutY.current = e.nativeEvent.layout.y;
          }}
        >
          <Text style={styles.label}>
            Username <Text style={styles.requiredStar}>*</Text>
          </Text>
          <View style={styles.inputContainer}>
            <Text style={styles.atSymbol}>@</Text>
            <TextInput
              ref={usernameRef}
              style={[styles.textInput, { paddingLeft: 4 }]}
              placeholder="yourhandle"
              placeholderTextColor="#64748B"
              value={username}
              onChangeText={(text) => {
                const sanitized = text.replace(/^@/, '').toLowerCase().replace(/[^a-z0-9_]/g, '');
                setUsername(sanitized);
                if (formError) setFormError(null);
              }}
              onFocus={() => registerInputFocus(formCardLayoutY.current + usernameLayoutY.current)}
              returnKeyType="next"
              onSubmitEditing={() => bioRef.current?.focus()}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={30}
            />
          </View>
          <View style={styles.helperArea}>{renderUsernameIndicator()}</View>
        </View>

        {/* Bio */}
        <View
          style={styles.fieldGroup}
          onLayout={(e) => {
            bioLayoutY.current = e.nativeEvent.layout.y;
          }}
        >
          <View style={styles.labelRow}>
            <Text style={styles.label}>Bio</Text>
            <Text style={styles.charCounter}>{bio.length}/150</Text>
          </View>
          <View style={[styles.inputContainer, styles.bioContainer]}>
            <TextInput
              ref={bioRef}
              style={[styles.textInput, styles.bioInput]}
              placeholder="What hobbies or activities excite you?"
              placeholderTextColor="#64748B"
              value={bio}
              onChangeText={(text) => {
                if (text.length <= 150) setBio(text);
              }}
              onFocus={() => registerInputFocus(formCardLayoutY.current + bioLayoutY.current)}
              multiline
              numberOfLines={3}
              maxLength={150}
              textAlignVertical="top"
            />
          </View>
        </View>

        {/* Date of Birth */}
        <View
          style={styles.fieldGroup}
          onLayout={(e) => {
            dobLayoutY.current = e.nativeEvent.layout.y;
          }}
        >
          <View style={styles.labelRow}>
            <Text style={styles.label}>
              Date of Birth <Text style={styles.requiredStar}>*</Text>
            </Text>
            <Text style={styles.ageBadge}>18+ only</Text>
          </View>

          <View style={styles.dobRow}>
            <View style={[styles.inputContainer, styles.dobDay]}>
              <TextInput
                style={[styles.textInput, styles.dobInput]}
                placeholder="DD"
                placeholderTextColor="#64748B"
                keyboardType="numeric"
                maxLength={2}
                value={day}
                onFocus={() => registerInputFocus(formCardLayoutY.current + dobLayoutY.current, 0)}
                onChangeText={(val) => {
                  setDay(val);
                  if (val.length === 2) monthRef.current?.focus();
                  if (formError) setFormError(null);
                }}
              />
            </View>

            <View style={[styles.inputContainer, styles.dobMonth]}>
              <TextInput
                ref={monthRef}
                style={[styles.textInput, styles.dobInput]}
                placeholder="MM"
                placeholderTextColor="#64748B"
                keyboardType="numeric"
                maxLength={2}
                value={month}
                onFocus={() => registerInputFocus(formCardLayoutY.current + dobLayoutY.current, 0)}
                onChangeText={(val) => {
                  setMonth(val);
                  if (val.length === 2) yearRef.current?.focus();
                  if (formError) setFormError(null);
                }}
              />
            </View>

            <View style={[styles.inputContainer, styles.dobYear]}>
              <TextInput
                ref={yearRef}
                style={[styles.textInput, styles.dobInput]}
                placeholder="YYYY"
                placeholderTextColor="#64748B"
                keyboardType="numeric"
                maxLength={4}
                value={year}
                onFocus={() => registerInputFocus(formCardLayoutY.current + dobLayoutY.current, 0)}
                onChangeText={(val) => {
                  setYear(val);
                  if (formError) setFormError(null);
                }}
              />
            </View>
          </View>
        </View>
      </View>
    </KeyboardAwareContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[4],
    paddingBottom: Spacing[8],
  },
  headingArea: {
    marginBottom: Spacing[3],
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xxl,
    color: '#FFFFFF',
    letterSpacing: -0.4,
    marginBottom: Spacing[1],
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#94A3B8',
    lineHeight: 20,
  },
  photoSection: {
    alignItems: 'center',
    marginBottom: Spacing[4],
  },
  avatarWrapper: {
    width: 84,
    height: 84,
    borderRadius: 42,
    position: 'relative',
    borderWidth: 2,
    borderColor: '#262933',
    backgroundColor: '#12141C',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#161822',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF', // High-contrast neutral white
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#08090C',
  },
  uploadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8, 9, 12, 0.75)',
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoActions: {
    alignItems: 'center',
    marginTop: Spacing[2],
  },
  photoTextBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  photoBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    color: '#FFFFFF',
  },
  photoOptional: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#64748B',
    marginTop: 1,
  },
  formCard: {
    backgroundColor: '#12141C',
    borderRadius: Radii.lg,
    padding: Spacing[4],
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  fieldGroup: {
    marginBottom: Spacing[3],
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: '#CBD5E1',
    letterSpacing: 0.3,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  requiredStar: {
    color: '#9CA3AF',
  },
  charCounter: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#64748B',
  },
  ageBadge: {
    fontFamily: FontFamily.medium,
    fontSize: 10,
    color: '#94A3B8',
    backgroundColor: '#1C1F2B',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#262933',
    borderRadius: Radii.md,
    paddingHorizontal: Spacing[3],
    minHeight: 48,
  },
  atSymbol: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: '#64748B',
    marginRight: 2,
  },
  textInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: '#FFFFFF',
    paddingVertical: Platform.OS === 'android' ? 8 : 10,
  },
  bioContainer: {
    minHeight: 88,
    alignItems: 'flex-start',
    paddingVertical: Spacing[2],
  },
  bioInput: {
    minHeight: 76,
    textAlignVertical: 'top',
  },
  dobRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dobDay: {
    flex: 2,
  },
  dobMonth: {
    flex: 2,
  },
  dobYear: {
    flex: 3,
  },
  dobInput: {
    textAlign: 'center',
  },
  helperArea: {
    marginTop: 6,
    minHeight: 20,
  },
  helperText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#64748B',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
  },
  networkErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
  },
  retryChip: {
    backgroundColor: '#261F12',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#F59E0B',
    marginLeft: 6,
  },
  retryChipText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    color: '#F59E0B',
  },
});
