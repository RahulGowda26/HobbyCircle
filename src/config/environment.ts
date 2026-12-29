/**
 * FORAY Mobile App Environment Configuration
 *
 * Strict build-profile environment resolution with Production-by-Default security:
 * 1. Explicit build profile environment (process.env.EXPO_PUBLIC_APP_ENV)
 *    - 'dev' | 'development' -> 'dev'
 *    - 'staging' | 'preview' -> 'staging'
 *    - 'production' | 'prod' -> 'production'
 * 2. If EXPO_PUBLIC_APP_ENV is omitted or invalid:
 *    - Development runtime (__DEV__ === true) -> 'dev'
 *    - Release binary (__DEV__ === false) -> STRICTLY 'production'
 *
 * This guarantees production release builds cannot accidentally fetch DEV configurations.
 */

export type AppEnvironment = 'dev' | 'staging' | 'production';

export function getAppEnvironment(): AppEnvironment {
  const envVar = (process.env.EXPO_PUBLIC_APP_ENV || '').toLowerCase().trim();

  if (envVar === 'dev' || envVar === 'development') {
    return 'dev';
  }
  if (envVar === 'staging' || envVar === 'preview') {
    return 'staging';
  }
  if (envVar === 'production' || envVar === 'prod') {
    return 'production';
  }

  // Safe boundary fallback: Metro/dev-client uses 'dev', release builds strictly default to 'production'
  return __DEV__ ? 'dev' : 'production';
}

export const APP_ENV: AppEnvironment = getAppEnvironment();

