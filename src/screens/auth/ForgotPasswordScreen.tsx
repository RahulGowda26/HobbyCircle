// ForgotPasswordScreen — Real Supabase password reset request
// Uses a generic success message to prevent account enumeration

import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Keyboard,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../types/navigation';
import { AuthService } from '../../services/auth.service';
import { FormTextInput } from '../../components/ui/FormTextInput';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

function validateEmail(email: string): string | undefined {
  if (!email.trim()) return 'Email is required.';
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) return 'Please enter a valid email address.';
}

export function ForgotPasswordScreen({ navigation }: Props) {
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 640;
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  async function handleResetRequest() {
    Keyboard.dismiss();
    const error = validateEmail(email);
    setEmailError(error);

    if (error) return;

    setIsLoading(true);
    try {
      await AuthService.requestPasswordReset({ email });
      // Always show success even if email doesn't exist (security best practice)
      setIsSuccess(true);
    } catch (err) {
      // In a real app we might log this, but we don't show it to the user
      // unless it's a generic network error.
      setIsSuccess(true);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isWideWeb && styles.webScrollContent,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={isWideWeb ? styles.webCard : undefined}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
        </View>

        {isSuccess ? (
          <View style={styles.successArea}>
            <View style={styles.iconCircle}>
              <Text style={styles.iconText}>✉️</Text>
            </View>
            <Text style={styles.title}>Check your email</Text>
            <Text style={styles.subtitle}>
              If an account exists for {email}, we've sent instructions to reset your password.
            </Text>
            <View style={styles.buttonSpacing} />
            <PrimaryButton
              title="Return to login"
              onPress={() => navigation.navigate('Login')}
            />
          </View>
        ) : (
          <>
            {/* Title */}
            <View style={styles.titleArea}>
              <Text style={styles.title} accessibilityRole="header">
                Reset password
              </Text>
              <Text style={styles.subtitle}>
                Enter the email associated with your account and we'll send you a link to reset your password.
              </Text>
            </View>

            {/* Form */}
            <View style={styles.form}>
              <FormTextInput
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
                returnKeyType="done"
                onSubmitEditing={handleResetRequest}
              />

              <PrimaryButton
                title={isLoading ? 'Sending...' : 'Send reset link'}
                isLoading={isLoading}
                onPress={handleResetRequest}
              />
            </View>
          </>
        )}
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
  webScrollContent: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 48,
  },
  webCard: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#0A0C10',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 32,
    paddingVertical: 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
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
    marginBottom: Spacing[4],
  },
  successArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: '20%', // Offset for visual center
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
  buttonSpacing: {
    height: Spacing[8],
    width: '100%',
  },
});
