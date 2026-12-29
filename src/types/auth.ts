// Authentication-related types

import type { Session, User } from '@supabase/supabase-js';

export interface AuthState {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isInitialized: boolean;
  isOnboarded: boolean;
  isPasswordRecovery: boolean;
  recoveryError: string | null;
}

export interface AuthContextValue extends AuthState {
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  setIsOnboarded: (val: boolean) => void;
  completePasswordRecovery: () => void;
  cancelPasswordRecovery: () => Promise<void>;
  clearRecoveryError: () => void;
}

export interface SignUpCredentials {
  email: string;
  password: string;
  fullName?: string;
  dob?: string;
}

export interface SignInCredentials {
  email: string;
  password: string;
}

export interface PasswordResetRequest {
  email: string;
}
