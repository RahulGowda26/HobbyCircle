// AuthContext — provides session state to the entire app
// Subscribes to Supabase auth state changes as the single source of truth.
// All navigation decisions flow from this context — no manual session checks.

import React, { createContext, useEffect, useState, useCallback, useRef } from 'react';
import { DeviceEventEmitter, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import { AuthService } from '../../services/auth.service';
import { ProfileService } from '../../services/profile.service';
import { ChatService } from '../../services/chat.service';
import { AppCacheService } from '../../services/cache.service';
import { goalService } from '../../services/goal.service';
import { friendPlanService } from '../../services/friend-plan.service';
import { userActivityService } from '../../services/tracker/user-activity.service';
import { AppAlert } from '../../components/ui/AppDialog';
import type { AuthContextValue } from '../../types/auth';

export const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: React.ReactNode;
  initialSession?: Session | null;
  initialUser?: User | null;
  initialIsOnboarded?: boolean;
}

interface ParsedAuthUrl {
  accessToken?: string;
  refreshToken?: string;
  code?: string;
  type?: string;
  errorCode?: string;
  errorDescription?: string;
  isRecovery: boolean;
}

function parseAuthUrl(urlStr: string): ParsedAuthUrl {
  const result: ParsedAuthUrl = { isRecovery: false };
  if (!urlStr) return result;

  try {
    const isResetPasswordPath = urlStr.includes('reset-password');

    // 1. Parse query parameters
    if (urlStr.includes('?')) {
      const queryPart = urlStr.split('?')[1].split('#')[0];
      const qParams = new URLSearchParams(queryPart);
      if (qParams.get('access_token')) result.accessToken = qParams.get('access_token')!;
      if (qParams.get('refresh_token')) result.refreshToken = qParams.get('refresh_token')!;
      if (qParams.get('code')) result.code = qParams.get('code')!;
      if (qParams.get('type')) result.type = qParams.get('type')!;
      if (qParams.get('error')) result.errorCode = qParams.get('error')!;
      if (qParams.get('error_code')) result.errorCode = qParams.get('error_code')!;
      if (qParams.get('error_description')) result.errorDescription = qParams.get('error_description')!;
    }

    // 2. Parse hash fragment
    if (urlStr.includes('#')) {
      const hashPart = urlStr.split('#')[1];
      const hParams = new URLSearchParams(hashPart);
      if (hParams.get('access_token')) result.accessToken = hParams.get('access_token')!;
      if (hParams.get('refresh_token')) result.refreshToken = hParams.get('refresh_token')!;
      if (hParams.get('type')) result.type = hParams.get('type')!;
      if (hParams.get('code')) result.code = hParams.get('code')!;
      if (hParams.get('error')) result.errorCode = hParams.get('error')!;
      if (hParams.get('error_code')) result.errorCode = hParams.get('error_code')!;
      if (hParams.get('error_description')) result.errorDescription = hParams.get('error_description')!;
    }

    if (result.type === 'recovery' || isResetPasswordPath) {
      result.isRecovery = true;
    }
  } catch {
    // Malformed URL ignored safely without exposing tokens
  }

  return result;
}

export function AuthProvider({
  children,
  initialSession,
  initialUser,
  initialIsOnboarded = false,
}: AuthProviderProps) {
  // An explicit null session is a completed startup check for a signed-out user.
  // Only an omitted prop means this provider must restore the session itself.
  const hasInitialData = initialSession !== undefined;
  const [session, setSession] = useState<Session | null>(initialSession ?? null);
  const [user, setUser] = useState<User | null>(initialUser ?? initialSession?.user ?? null);
  const [isOnboarded, setIsOnboarded] = useState<boolean>(initialIsOnboarded);
  const [isLoading, setIsLoading] = useState(!hasInitialData);
  const [isInitialized, setIsInitialized] = useState(hasInitialData);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const cachedProfileUserIdRef = useRef<string | null>(
    initialUser?.id ?? initialSession?.user?.id ?? null
  );
  const authTransitionVersionRef = useRef(0);

  // Ref to track recovery state synchronously during async auth state changes
  const isRecoveryRef = useRef(false);
  isRecoveryRef.current = isPasswordRecovery;

  // Startup already resolved onboarding for this user; skip duplicate INITIAL_SESSION queries.
  const initialStartupUserIdRef = useRef<string | null>(
    hasInitialData ? (initialUser?.id ?? initialSession?.user?.id ?? null) : null
  );

  useEffect(() => {
    // 1. If not pre-initialized with an active session, verify session from storage
    if (!hasInitialData) {
      const startupAuthVersion = authTransitionVersionRef.current;
      supabase.auth.getSession().then(async ({ data: { session: currentSession } }) => {
        // Ignore a startup lookup superseded by a newer auth event.
        if (authTransitionVersionRef.current !== startupAuthVersion) return;
        if (currentSession) {
          setSession(currentSession);
          setUser(currentSession.user ?? null);
          if (currentSession.user?.id) {
            cachedProfileUserIdRef.current = currentSession.user.id;
            try {
              const profile = await ProfileService.getProfile(currentSession.user.id);
              if (
                authTransitionVersionRef.current === startupAuthVersion &&
                cachedProfileUserIdRef.current === currentSession.user.id
              ) {
                setIsOnboarded(profile?.onboarding_completed === true);
              }
            } catch {
              if (authTransitionVersionRef.current === startupAuthVersion) {
                setIsOnboarded(false);
              }
            }
          }
        } else {
          setSession(null);
          setUser(null);
          setIsOnboarded(false);
        }
        setIsLoading(false);
        setIsInitialized(true);
      }).catch((sessionErr) => {
        if (__DEV__) {
          console.warn('[AuthContext] getSession error on mount:', sessionErr);
        }
        setIsLoading(false);
        setIsInitialized(true);
      });
    }

    // 2. Subscribe to auth state changes (sign in, sign out, token refresh, password recovery)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, updatedSession) => {
        authTransitionVersionRef.current += 1;
        const nextUserId = updatedSession?.user?.id ?? null;
        if (nextUserId !== cachedProfileUserIdRef.current) {
          // Clear only private, user-scoped profile/location data. In-flight
          // cache generations prevent a previous account's response returning later.
          AppCacheService.invalidate(/^(profile|location):/);
          AppCacheService.invalidate(/^(homeData:|homeTasks:|homeCommunities:)/);
          goalService.clearCache();
          friendPlanService.clearCache();
          userActivityService.clearCache();
          cachedProfileUserIdRef.current = nextUserId;
        }

        if (event === 'PASSWORD_RECOVERY') {
          isRecoveryRef.current = true;
          setIsPasswordRecovery(true);
          setSession(updatedSession);
          setUser(updatedSession?.user ?? null);
          setIsLoading(false);
          setIsInitialized(true);
          return;
        }

        if (event === 'SIGNED_OUT') {
          ChatService.cleanupUserMessaging();
          goalService.clearCache();
          friendPlanService.clearCache();
          userActivityService.clearCache();
          isRecoveryRef.current = false;
          setIsPasswordRecovery(false);
          initialStartupUserIdRef.current = null;
          setSession(null);
          setUser(null);
          setIsOnboarded(false);
          setIsLoading(false);
          setIsInitialized(true);
          return;
        }

        // Do not update onboarding status if in active password recovery
        let nextIsOnboarded = false;
        if (!isRecoveryRef.current && updatedSession?.user?.id) {
          // FIND-05: Check if this is the initial session for the user already resolved during startup
          const isInitialStartupUser =
            event === 'INITIAL_SESSION' &&
            initialStartupUserIdRef.current !== null &&
            updatedSession.user.id === initialStartupUserIdRef.current;

          if (isInitialStartupUser) {
            // StartupService already resolved onboarding for this user.
            // Consume the ref so subsequent auth events re-verify normally.
            initialStartupUserIdRef.current = null;
            nextIsOnboarded = isOnboarded;
          } else {
            try {
              const profile = await Promise.race([
                ProfileService.getProfile(updatedSession.user.id, true),
                new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
              ]);
              // An auth event may resolve after a subsequent account switch.
              if (cachedProfileUserIdRef.current === updatedSession.user.id) {
                nextIsOnboarded = profile?.onboarding_completed === true;
              }
            } catch {
              if (cachedProfileUserIdRef.current === updatedSession.user.id) {
                nextIsOnboarded = false;
              }
            }
          }
        } else if (!updatedSession?.user?.id) {
          nextIsOnboarded = false;
        }

        setIsOnboarded(nextIsOnboarded);
        setSession(updatedSession);
        setUser(updatedSession?.user ?? null);
        setIsLoading(false);
        setIsInitialized(true);
      }
    );

    // 3. Listen for incoming deep links (OAuth callback, email confirmation, password recovery)
    const handleDeepLink = async (event: { url: string }) => {
      if (!event.url) return;

      const parsed = parseAuthUrl(event.url);

      // Handle invalid or expired recovery link
      if (parsed.errorCode || parsed.errorDescription) {
        const friendlyMessage =
          parsed.errorCode === 'otp_expired' || parsed.errorDescription?.toLowerCase().includes('expired')
            ? 'This password reset link has expired. Please request a new one.'
            : 'This password reset link is invalid or has already been used. Please request a new one.';

        setRecoveryError(friendlyMessage);
        AppAlert.alert('Reset Link Error', friendlyMessage, [{ text: 'OK' }]);
        return;
      }

      // Handle Password Recovery flow
      if (parsed.isRecovery) {
        isRecoveryRef.current = true;
        setIsPasswordRecovery(true);
        setRecoveryError(null);

        if (parsed.code) {
          const { error } = await supabase.auth.exchangeCodeForSession(parsed.code);
          if (error) {
            isRecoveryRef.current = false;
            setIsPasswordRecovery(false);
            setRecoveryError('Failed to verify password reset code. Please request a new link.');
            AppAlert.alert('Reset Error', 'Failed to verify password reset code. Please request a new link.');
          }
          return;
        }

        if (parsed.accessToken && parsed.refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: parsed.accessToken,
            refresh_token: parsed.refreshToken,
          });
          if (error) {
            isRecoveryRef.current = false;
            setIsPasswordRecovery(false);
            setRecoveryError('Failed to establish reset session. Please request a new link.');
            AppAlert.alert('Reset Error', 'Failed to establish reset session. Please request a new link.');
          }
          return;
        }
      }

      // Handle normal OAuth redirect (e.g. Google/Apple callback)
      if (!parsed.isRecovery && (parsed.code || (parsed.accessToken && parsed.refreshToken))) {
        try {
          setIsLoading(true);
          const newSession = await AuthService.handleOAuthCallbackUrl(event.url);
          if (newSession) {
            setSession(newSession);
            setUser(newSession.user ?? null);
            if (newSession.user?.id) {
              try {
                const profile = await ProfileService.getProfile(newSession.user.id);
                setIsOnboarded(profile?.onboarding_completed === true);
              } catch {
                setIsOnboarded(false);
              }
            }
          }
        } catch (authErr) {
          if (__DEV__) {
            console.warn('[AuthContext] OAuth callback handling error:', authErr);
          }
        } finally {
          setIsLoading(false);
        }
      }
    };

    // On web, @supabase/supabase-js handles OAuth/recovery callbacks via detectSessionInUrl.
    if (Platform.OS === 'web') {
      return () => {
        subscription.unsubscribe();
      };
    }

    const linkingSub = Linking.addEventListener('url', handleDeepLink);
    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink({ url });
    });

    return () => {
      subscription.unsubscribe();
      linkingSub.remove();
    };
  }, [hasInitialData]);

  const signOut = useCallback(async () => {
    setIsLoading(true);
    ChatService.cleanupUserMessaging();
    AppCacheService.clear();
    goalService.clearCache();
    friendPlanService.clearCache();
    userActivityService.clearCache();
    initialStartupUserIdRef.current = null;
    await AsyncStorage.removeItem('@hobbicircle:demo_session').catch(() => {});
    try {
      await AuthService.signOut();
    } finally {
      setSession(null);
      setUser(null);
      setIsOnboarded(false);
      setIsPasswordRecovery(false);
      isRecoveryRef.current = false;
      setIsLoading(false);
    }
  }, []);

  const deleteAccount = useCallback(async () => {
    setIsLoading(true);
    ChatService.cleanupUserMessaging();
    AppCacheService.clear();
    goalService.clearCache();
    friendPlanService.clearCache();
    userActivityService.clearCache();
    initialStartupUserIdRef.current = null;
    try {
      await AuthService.deleteAccount();
      setSession(null);
      setUser(null);
      setIsOnboarded(false);
      setIsPasswordRecovery(false);
      isRecoveryRef.current = false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const completePasswordRecovery = useCallback(() => {
    isRecoveryRef.current = false;
    setIsPasswordRecovery(false);
    setRecoveryError(null);
    // Refresh onboarding status for the authenticated user
    if (session?.user?.id) {
      ProfileService.getProfile(session.user.id).then((profile) => {
        setIsOnboarded(profile?.onboarding_completed === true);
      }).catch(() => {
        setIsOnboarded(false);
      });
    }
  }, [session]);

  const cancelPasswordRecovery = useCallback(async () => {
    isRecoveryRef.current = false;
    setIsPasswordRecovery(false);
    setRecoveryError(null);
    await AuthService.signOut();
  }, []);

  const clearRecoveryError = useCallback(() => {
    setRecoveryError(null);
  }, []);

  const value: AuthContextValue = {
    session,
    user,
    isLoading,
    isInitialized,
    isOnboarded,
    isPasswordRecovery,
    recoveryError,
    setIsOnboarded,
    signOut,
    deleteAccount,
    completePasswordRecovery,
    cancelPasswordRecovery,
    clearRecoveryError,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
