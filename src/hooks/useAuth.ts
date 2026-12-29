// useAuth hook — consume AuthContext safely
// Throws if used outside AuthProvider (developer error prevention)

import { useContext } from 'react';
import { AuthContext } from '../features/auth/AuthContext';
import type { AuthContextValue } from '../types/auth';

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('[useAuth] Must be used within <AuthProvider>. Check your component tree.');
  }
  return context;
}
