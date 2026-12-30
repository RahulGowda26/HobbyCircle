// Supabase client — singleton, properly configured for React Native
// Uses AsyncStorage for session persistence across app restarts.
// Enforces bounded request timeouts and transient retries on idempotent reads.
// Credentials are read from EXPO_PUBLIC_ environment variables — never hardcoded.

import { Platform } from 'react-native';
import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    '[FORAY] Missing Supabase environment variables.\n' +
    'Please set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env.local'
  );
}

const DEFAULT_TIMEOUT_MS = 15000;
const UPLOAD_TIMEOUT_MS = 60000;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

async function fetchWithTimeoutAndRetry(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const method = (init?.method || 'GET').toUpperCase();
  const isStorageUpload = typeof input === 'string' && input.includes('/storage/v1/object');
  const timeoutMs = isStorageUpload ? UPLOAD_TIMEOUT_MS : DEFAULT_TIMEOUT_MS;
  const maxAttempts = method === 'GET' || method === 'HEAD' ? 2 : 1;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const callerSignal = init?.signal;

    const onCallerAbort = () => controller.abort();
    if (callerSignal) {
      if (callerSignal.aborted) {
        controller.abort();
      } else {
        callerSignal.addEventListener('abort', onCallerAbort, { once: true });
      }
    }

    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(input, {
        ...init,
        signal: controller.signal,
      });

      if (attempt < maxAttempts && RETRYABLE_STATUSES.has(response.status)) {
        await new Promise((r) => setTimeout(r, 250 * attempt));
        continue;
      }

      return response;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && !(callerSignal?.aborted)) {
        await new Promise((r) => setTimeout(r, 250 * attempt));
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
      if (callerSignal) {
        callerSignal.removeEventListener('abort', onCallerAbort);
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Network request failed');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web', // Parse OAuth/recovery callbacks from URL on web; disabled on native
  },
  global: {
    fetch: fetchWithTimeoutAndRetry,
  },
});
