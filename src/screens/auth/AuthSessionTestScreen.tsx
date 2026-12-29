// AuthSessionTestScreen — Temporary authenticated landing screen for FORAY auth testing
// Shows authentication verification details, profile data, and allows signing out or editing personal details.

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Image, ActivityIndicator } from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import { ProfileService } from '../../services/profile.service';
import type { ProfileRow } from '../../types/database';
import {
  AuthScreenContainer,
  AuthHeader,
  AuthButton,
} from '../../components/auth';
import { FontFamily } from '../../theme';
import { Ionicons } from '@expo/vector-icons';

interface AuthSessionTestScreenProps {
  onNavigateToPersonalDetails?: () => void;
}

export function AuthSessionTestScreen({
  onNavigateToPersonalDetails,
}: AuthSessionTestScreenProps) {
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    if (user?.id) {
      ProfileService.getProfile(user.id, true)
        .then((data) => setProfile(data))
        .catch((err) => console.warn('[AuthSessionTestScreen] Profile fetch error:', err))
        .finally(() => setIsLoadingProfile(false));
    } else {
      setIsLoadingProfile(false);
    }
  }, [user?.id]);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
    } catch (err) {
      console.warn('[AuthSessionTestScreen] Sign out error:', err);
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <AuthScreenContainer>
      <AuthHeader showBack={false} />

      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Ionicons name="checkmark-circle-outline" size={40} color="#FFFFFF" />
        </View>

        <Text style={styles.title}>Authenticated</Text>
        <Text style={styles.subtitle}>
          Your production Supabase session is active.
        </Text>

        <View style={styles.divider} />

        {isLoadingProfile ? (
          <ActivityIndicator size="small" color="#FFFFFF" style={{ marginVertical: 16 }} />
        ) : (
          <View style={styles.infoSection}>
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
            ) : null}

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>EMAIL</Text>
              <Text style={styles.infoValue}>{user?.email || 'N/A'}</Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>NAME</Text>
              <Text style={styles.infoValue}>{profile?.first_name || 'Not set'}</Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>DATE OF BIRTH</Text>
              <Text style={styles.infoValue}>{profile?.date_of_birth || 'Not set'}</Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>USER ID</Text>
              <Text style={styles.infoValueMono} numberOfLines={1}>
                {user?.id || 'N/A'}
              </Text>
            </View>
          </View>
        )}
      </View>

      <View style={styles.actionsArea}>
        {onNavigateToPersonalDetails ? (
          <AuthButton
            title="Edit Personal Details"
            onPress={onNavigateToPersonalDetails}
            variant="secondary"
            style={styles.editButton}
          />
        ) : null}

        <AuthButton
          title="Sign Out"
          onPress={handleSignOut}
          isLoading={isSigningOut}
          variant="primary"
        />
      </View>
    </AuthScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#141518',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#24272E',
    padding: 24,
    alignItems: 'center',
    marginTop: 16,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#1E2026',
    borderWidth: 1,
    borderColor: '#2D3038',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    color: '#FFFFFF',
    marginBottom: 6,
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
  },
  divider: {
    width: '100%',
    height: 1,
    backgroundColor: '#24272E',
    marginVertical: 20,
  },
  infoSection: {
    width: '100%',
    alignItems: 'center',
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#24272E',
  },
  infoRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1C22',
  },
  infoLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#6B7280',
    letterSpacing: 0.8,
  },
  infoValue: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  infoValueMono: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#9CA3AF',
    maxWidth: '60%',
  },
  actionsArea: {
    marginTop: 24,
    marginBottom: 20,
  },
  editButton: {
    marginBottom: 10,
  },
});
