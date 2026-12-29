// StartupService — resolves the secure session and initial route after the
// native splash is visible. Fonts and profile checks run alongside startup.

import * as Font from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { ProfileService } from './profile.service';

export type StartupDestination = 'Login' | 'Onboarding' | 'Home';

export interface StartupResult {
  session: Session | null;
  user: User | null;
  isOnboarded: boolean;
  initialDestination: StartupDestination;
  profileFetchFailed?: boolean;
}

/**
 * Executes a promise with a bounded timeout.
 * Automatically clears the timer on settlement and prevents unhandled promise rejections.
 */
function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  fallbackValue?: T,
  errorMessage?: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const timeoutPromise = new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => {
      if (fallbackValue !== undefined) {
        resolve(fallbackValue);
      } else {
        reject(new Error(errorMessage || `Operation timed out after ${ms}ms`));
      }
    }, ms);
  });

  // Attach a no-op catch handler to prevent unhandled rejection if promise rejects after timeout
  promise.catch(() => {});

  return Promise.race([
    promise.finally(() => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    }),
    timeoutPromise,
  ]);
}

export class StartupService {
  /**
   * Run the complete startup sequence with bounded timeouts.
   * Guaranteed to resolve an authoritative destination:
   * - Logged-out user -> Login
   * - Logged-in user with onboarding incomplete -> Onboarding
   * - Logged-in user with onboarding complete -> Home
   */
  static async initialize(): Promise<StartupResult> {
    try {
      // 1. Font loading promise (local bundle fonts)
      const fontsPromise = Font.loadAsync({
        Inter_400Regular,
        Inter_500Medium,
        Inter_600SemiBold,
        Inter_700Bold,
        Inter_800ExtraBold,
      }).catch((err) => {
        console.warn('[StartupService] Font loading warning:', err);
      });

      // 2. Auth session restoration with 3.5s bounded timeout (S-02)
      // If token refresh stalls on a dead cellular connection, times out without destroying stored tokens
      const sessionPromise = withTimeout(
        supabase.auth.getSession(),
        3500,
        { data: { session: null }, error: new Error('SESSION_TIMEOUT') as any },
        'SESSION_TIMEOUT'
      ).catch((err) => {
        console.warn('[StartupService] getSession warning / timeout:', err);
        return { data: { session: null }, error: err };
      });

      // Restore auth and ensure fonts are ready before initial screen layout
      const sessionResult = await sessionPromise;
      try {
        await fontsPromise;
      } catch (err) {
        console.warn('[StartupService] Font await warning:', err);
      }
      let session = sessionResult?.data?.session ?? null;
      let user = session?.user ?? null;

      let isOnboarded = false;
      let profileFetchFailed = false;

      // If no active session, direct to Login screen for real auth
      let initialDestination: StartupDestination = 'Login';
      if (!session || !user) {
        session = null;
        user = null;
        isOnboarded = false;
        initialDestination = 'Login';
      } else if (user?.id) {
        try {
          isOnboarded = (await withTimeout(
            ProfileService.getOnboardingStatus(user.id),
            4500,
            undefined,
            'PROFILE_TIMEOUT'
          )) === true;
        } catch (profileErr) {
          if (__DEV__) {
            console.warn('[StartupService] Profile check warning or timeout:', profileErr);
          }
          profileFetchFailed = true;
        }

        if (profileFetchFailed) {
          // Without the server-owned onboarding bit, do not grant the Home
          // route based on a timeout or stale local profile data.
          initialDestination = 'Onboarding';
          isOnboarded = false;
        } else {
          initialDestination = isOnboarded ? 'Home' : 'Onboarding';
        }
      }


      return {
        session,
        user,
        isOnboarded,
        initialDestination,
        profileFetchFailed,
      };
    } catch (criticalErr) {
      console.error('[StartupService] Critical initialization error:', criticalErr);
      return {
        session: null,
        user: null,
        isOnboarded: false,
        initialDestination: 'Login',
        profileFetchFailed: true,
      };
    }
  }
}
