// Auth Service — all Supabase Auth operations
// All errors are mapped to human-readable messages here.
// Raw Supabase error strings never propagate to the UI.

import { DeviceEventEmitter, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { toUserSafeError } from '../utils/safeError';
import type { SignUpCredentials, SignInCredentials, PasswordResetRequest } from '../types/auth';

WebBrowser.maybeCompleteAuthSession();

// ─── Error message mapping ─────────────────────────────────────────────────

function mapAuthError(error: unknown): string {
  if (!error || typeof error !== 'object') {
    return 'Something went wrong. Please try again.';
  }

  const err = error as { message?: string; status?: number };
  const msg = err.message?.toLowerCase() ?? '';

  // Non-enumerating auth messages: avoid revealing whether an email is registered or unconfirmed
  if (
    msg.includes('invalid login credentials') ||
    msg.includes('invalid credentials') ||
    msg.includes('email not confirmed')
  ) {
    return "That email or password doesn't look right, or your email isn't verified yet. Please check and try again.";
  }
  if (msg.includes('user already registered') || msg.includes('already been registered')) {
    return 'Unable to complete registration with those details. Please check your inbox or try signing in.';
  }
  if (msg.includes('password should be at least')) {
    return 'Your password must be at least 6 characters long.';
  }
  if (msg.includes('unable to validate email address') || msg.includes('invalid email')) {
    return 'Please enter a valid email address.';
  }
  if (msg.includes('email rate limit exceeded') || msg.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment before trying again.';
  }
  if (msg.includes('network') || msg.includes('failed to fetch') || msg.includes('fetch')) {
    return 'Network error. Please check your connection and try again.';
  }
  if (msg.includes('token has expired') || msg.includes('jwt expired')) {
    return 'Your session has expired. Please log in again.';
  }
  if (msg.includes('signup is disabled')) {
    return 'New registrations are temporarily unavailable. Please try again later.';
  }

  // Development: log the raw error for debugging
  if (__DEV__) {
    console.warn('[AuthService] Unmapped error:', error);
  }

  return 'Something went wrong. Please try again.';
}

// ─── Auth Operations ───────────────────────────────────────────────────────

const exchangingCodes = new Set<string>();

function getAuthRedirectUrl(nativePath: string): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return window.location.origin;
  }
  return Linking.createURL(nativePath, { scheme: 'hobbicircle' }) || `hobbicircle://${nativePath}`;
}

export const AuthService = {
  /**
   * Sign up a new user with email and password.
   * Returns { requiresEmailConfirmation: boolean } so the UI can route accordingly.
   */
  async signUp(credentials: SignUpCredentials): Promise<{ requiresEmailConfirmation: boolean }> {
    const { data, error } = await supabase.auth.signUp({
      email: credentials.email.trim().toLowerCase(),
      password: credentials.password,
      options: {
        emailRedirectTo: getAuthRedirectUrl('auth/callback'),
        data: {
          first_name: credentials.fullName?.trim(),
          date_of_birth: credentials.dob,
        },
      },
    });

    if (error) {
      if (__DEV__) {
        console.warn('[AuthService] signUp error:', error.message, 'status:', error.status);
      }
      throw new Error(mapAuthError(error));
    }

    // Supabase returns a session immediately if email confirmation is disabled.
    // If confirmation is required, session will be null and user.identities will be empty or
    // user.confirmed_at will be null.
    const requiresEmailConfirmation =
      data.session === null &&
      (data.user?.identities?.length === 0 || !data.user?.confirmed_at);

    return { requiresEmailConfirmation };
  },

  /**
   * Sign in with email and password.
   * Returns authenticated session and user.
   */
  async signIn(credentials: SignInCredentials): Promise<{ session: Session | null; user: User | null }> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: credentials.email.trim().toLowerCase(),
      password: credentials.password,
    });

    if (error) {
      if (__DEV__) {
        console.warn('[AuthService] signIn error:', error.message, 'status:', error.status);
      }
      throw new Error(mapAuthError(error));
    }

    return { session: data.session, user: data.user };
  },

  /**
   * Request a password reset email.
   * Uses a generic success message to avoid account enumeration.
   */
  async requestPasswordReset(request: PasswordResetRequest): Promise<void> {
    const redirectUrl = getAuthRedirectUrl('auth/reset-password');
    const { error } = await supabase.auth.resetPasswordForEmail(
      request.email.trim().toLowerCase(),
      {
        redirectTo: redirectUrl,
      }
    );

    if (error) {
      // Don't throw for rate limiting specifically — it reveals account existence.
      // Log but show generic message.
      if (__DEV__) {
        console.warn('[AuthService] Password reset error:', error);
      }
      // Show generic success regardless (avoids account enumeration)
      return;
    }
  },

  /**
   * Update the authenticated user's password (used in password recovery flow).
   */
  async updatePassword(password: string): Promise<void> {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      if (__DEV__) {
        console.warn('[AuthService] updatePassword error:', error.message);
      }
      throw new Error(mapAuthError(error));
    }
  },

  /**
   * Verify email using a 6-digit OTP token.
   */
  async verifyEmailOtp({ email, token }: { email: string; token: string }): Promise<void> {
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedToken = token.trim();

    // Try 'signup' verification first
    let result = await supabase.auth.verifyOtp({
      email: trimmedEmail,
      token: trimmedToken,
      type: 'signup',
    });

    // If signup fails, also attempt 'email' type (e.g. for existing accounts)
    if (result.error) {
      if (__DEV__) {
        console.warn('[AuthService] verifyOtp (signup) failed, trying (email). Error:', result.error.message);
      }
      result = await supabase.auth.verifyOtp({
        email: trimmedEmail,
        token: trimmedToken,
        type: 'email',
      });
    }

    if (result.error) {
      if (__DEV__) {
        console.warn('[AuthService] verifyOtp failed entirely:', result.error.message);
      }
      throw new Error(mapAuthError(result.error));
    }
  },

  /**
   * Perform OAuth sign-in with Google or Apple.
   * Handles Android Chrome Custom Tab dismissal gracefully by concurrently listening
   * to Linking URL events and openAuthSessionAsync.
   */
  async performOAuth(provider: 'google' | 'apple'): Promise<Session | null> {
    const redirectUrl = getAuthRedirectUrl('auth/callback');

    if (Platform.OS === 'web') {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: redirectUrl,
        },
      });

      if (error) {
        throw new Error(mapAuthError(error));
      }

      // Browser navigates away to provider; Supabase JS hydrates the session on return.
      return null;
    }

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: redirectUrl,
        skipBrowserRedirect: true,
      },
    });

    if (error) {
      throw new Error(mapAuthError(error));
    }

    if (!data?.url) {
      throw new Error(`Could not initiate ${provider} authentication.`);
    }

    let urlCaptured: string | null = null;
    let linkingSub: { remove: () => void } | null = null;

    const urlPromise = new Promise<string>((resolve) => {
      const sub = Linking.addEventListener('url', (event) => {
        if (event.url && (event.url.includes('code=') || event.url.includes('access_token=') || event.url.includes('error='))) {
          urlCaptured = event.url;
          resolve(event.url);
        }
      });
      linkingSub = sub;
    });

    try {
      const browserPromise = WebBrowser.openAuthSessionAsync(data.url, redirectUrl);

      // Wait for either the browser session to complete or the URL event to arrive
      const authResult = await Promise.race([
        browserPromise.then((res) => {
          if (res.type === 'success' && res.url) {
            return res.url;
          }
          return null;
        }),
        urlPromise,
      ]);

      const finalUrl = authResult || urlCaptured;
      if (finalUrl) {
        return await AuthService.handleOAuthCallbackUrl(finalUrl);
      }

      // If browser was dismissed/canceled on Android without URL immediately resolving,
      // allow a short 1.2s window for the OS intent to deliver the link
      const lateUrl = await Promise.race([
        urlPromise,
        new Promise<null>((res) => setTimeout(() => res(null), 1200)),
      ]);

      if (lateUrl) {
        return await AuthService.handleOAuthCallbackUrl(lateUrl);
      }

      return null;
    } finally {
      if (linkingSub) {
        (linkingSub as { remove: () => void }).remove();
      }
      try {
        WebBrowser.maybeCompleteAuthSession();
      } catch {}
    }
  },

  /**
   * Sign in with Google using Supabase OAuth and custom scheme redirect.
   * Auto-permits and saves session without repetitive prompts.
   */
  async signInWithGoogle(): Promise<Session | null> {
    return AuthService.performOAuth('google');
  },

  /**
   * Sign in with Apple using Supabase OAuth and custom scheme redirect.
   */
  async signInWithApple(): Promise<Session | null> {
    return AuthService.performOAuth('apple');
  },

  /**
   * Process OAuth callback URL: handles both PKCE code exchange and implicit grant tokens.
   * Deduplicates concurrent calls to prevent "code already used" invalid_grant errors.
   */
  async handleOAuthCallbackUrl(urlStr: string): Promise<Session | null> {
    if (!urlStr) return null;

    let code: string | undefined;
    let accessToken: string | undefined;
    let refreshToken: string | undefined;
    let errorCode: string | undefined;
    let errorDesc: string | undefined;

    // 1. Check query parameters (?code=... or ?access_token=...)
    if (urlStr.includes('?')) {
      const queryPart = urlStr.split('?')[1].split('#')[0];
      const qParams = new URLSearchParams(queryPart);
      code = qParams.get('code') || undefined;
      accessToken = qParams.get('access_token') || undefined;
      refreshToken = qParams.get('refresh_token') || undefined;
      errorCode = qParams.get('error') || qParams.get('error_code') || undefined;
      errorDesc = qParams.get('error_description') || undefined;
    }

    // 2. Check hash fragment (#access_token=... or #code=...)
    if (urlStr.includes('#')) {
      const hashPart = urlStr.split('#')[1];
      const hParams = new URLSearchParams(hashPart);
      if (!code) code = hParams.get('code') || undefined;
      if (!accessToken) accessToken = hParams.get('access_token') || undefined;
      if (!refreshToken) refreshToken = hParams.get('refresh_token') || undefined;
      if (!errorCode) errorCode = hParams.get('error') || hParams.get('error_code') || undefined;
      if (!errorDesc) errorDesc = hParams.get('error_description') || undefined;
    }

    // 3. Fallback: Linking.parse
    if (!code && !accessToken) {
      const parsed = Linking.parse(urlStr);
      if (parsed.queryParams) {
        code = (parsed.queryParams.code as string) || undefined;
        accessToken = (parsed.queryParams.access_token as string) || undefined;
        refreshToken = (parsed.queryParams.refresh_token as string) || undefined;
        errorCode = (parsed.queryParams.error as string) || (parsed.queryParams.error_code as string) || undefined;
        errorDesc = (parsed.queryParams.error_description as string) || undefined;
      }
    }

    if (errorCode || errorDesc) {
      throw new Error(errorDesc || errorCode || 'Authentication failed. Please try again.');
    }

    // Deduplication check for PKCE code
    if (code) {
      if (exchangingCodes.has(code)) {
        const { data } = await supabase.auth.getSession();
        return data.session;
      }
      exchangingCodes.add(code);
      try {
        const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          // If code was already exchanged by another listener, return current session if active
          const { data: currentSessionData } = await supabase.auth.getSession();
          if (currentSessionData.session) {
            return currentSessionData.session;
          }
          throw new Error(mapAuthError(exchangeError));
        }
        return data.session;
      } finally {
        setTimeout(() => exchangingCodes.delete(code!), 30000);
      }
    }

    // Deduplication check for implicit grant tokens
    if (accessToken && refreshToken) {
      const tokenKey = `${accessToken.slice(0, 10)}_${refreshToken.slice(0, 10)}`;
      if (exchangingCodes.has(tokenKey)) {
        const { data } = await supabase.auth.getSession();
        return data.session;
      }
      exchangingCodes.add(tokenKey);
      try {
        const { data, error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (sessionError) {
          throw new Error(mapAuthError(sessionError));
        }
        return data.session;
      } finally {
        setTimeout(() => exchangingCodes.delete(tokenKey), 30000);
      }
    }

    return null;
  },

  /**
   * Resend email verification link.
   */
  async resendVerificationEmail(email: string): Promise<void> {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
    });

    if (error) {
      if (__DEV__) {
        console.warn('[AuthService] resendVerificationEmail error:', error.message);
      }
      throw new Error(mapAuthError(error));
    }
  },

  /**
   * Sign out the current user. Clears session from storage.
   */
  async signOut(): Promise<void> {
    try {
      const { error } = await supabase.auth.signOut();
      if (error && __DEV__) {
        console.warn('[AuthService] Sign out error:', error);
      }
    } catch (err) {
      if (__DEV__) {
        console.warn('[AuthService] Sign out exception:', err);
      }
    }
  },

  /**
   * Permanently deletes the authenticated user's account and all associated data.
   * 1. Verifies active session with Supabase Auth server.
   * 2. Removes user physical media from Supabase Storage buckets via Storage API.
   * 3. Calls the server-side delete_user_account RPC function to purge database records.
   * 4. Clears local session and targeted application cache keys.
   */
  async deleteAccount(): Promise<void> {
    // 1. Verify active session directly against Supabase Auth server
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user?.id) {
      throw new Error('Your session has expired. Please sign in again to delete your account.');
    }

    const userId = user.id;

    // 2. Proactively remove user media from Storage buckets via client Storage API
    const buckets = ['avatars', 'stories', 'posts'];
    for (const bucket of buckets) {
      try {
        const { data: files, error: listError } = await supabase.storage.from(bucket).list(userId);
        if (!listError && files && files.length > 0) {
          const filePaths = files.map((f) => `${userId}/${f.name}`);
          await supabase.storage.from(bucket).remove(filePaths);
        }
      } catch (storageErr) {
        if (__DEV__) {
          console.warn(`[AuthService] Storage cleanup error for ${bucket}:`, storageErr);
        }
      }
    }

    // 3. Call server-side deletion function via authenticated RPC
    const { error: rpcError } = await supabase.rpc('delete_user_account');
    if (rpcError) {
      if (__DEV__) {
        console.warn('[AuthService] delete_user_account error:', rpcError.message);
      }
      throw new Error(toUserSafeError(rpcError, 'Failed to delete account from server.'));
    }

    // 4. After server confirms deletion, clear session
    try {
      await supabase.auth.signOut();
    } catch (err) {
      if (__DEV__) {
        console.warn('[AuthService] Sign out during account deletion error:', err);
      }
    }

    // 5. Targeted AsyncStorage cleanup (covers both @hobbicircle and legacy @hobbycircle prefixes + auth tokens)
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const targetKeys = allKeys.filter(
        (key) =>
          key.startsWith('@hobbicircle') ||
          key.startsWith('@hobbycircle') ||
          key.startsWith('sb-') ||
          key.includes('supabase.auth')
      );
      if (targetKeys.length > 0) {
        await Promise.all(targetKeys.map((key) => AsyncStorage.removeItem(key)));
      }
    } catch (storageErr) {
      if (__DEV__) {
        console.warn('[AuthService] Targeted AsyncStorage cleanup error:', storageErr);
      }
    }
  },
};
