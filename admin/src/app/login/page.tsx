'use client';

import React, { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';
import { EnvironmentIndicator } from '../../components/layout/EnvironmentIndicator';
import { Shield, Lock, Mail, ArrowRight, AlertCircle, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get('redirectTo') || '/';
  // Strictly permit relative internal paths only to prevent open-redirect attacks
  const redirectTo = /^\/(?!\/)/.test(rawRedirect) ? rawRedirect : '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMessage('Please provide both email and password.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMessage(error.message);
        setLoading(false);
        return;
      }

      if (data.user) {
        // Successful authentication: hard navigate to admin portal to guarantee cookie dispatch
        window.location.href = redirectTo;
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Authentication failed. Please verify credentials.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-foray-bg relative overflow-hidden">
      {/* Background Subtle Accent Glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[300px] bg-foray-accent/5 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-foray-surface border border-foray-border rounded-2xl p-8 shadow-2xl relative z-10">
        {/* Header with Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-foray-accent to-[#A87A38] text-foray-bg font-extrabold text-xl shadow-lg mb-4">
            F
          </div>
          <div className="flex items-center justify-center space-x-2">
            <h1 className="text-2xl font-bold tracking-tight text-foray-text">FORAY</h1>
            <span className="text-xs font-mono tracking-widest text-foray-accent uppercase font-bold px-2 py-0.5 bg-foray-accent-muted border border-foray-accent/30 rounded">
              CONTROL
            </span>
          </div>
          <p className="text-xs text-foray-muted mt-2">
            Central Administrative Operating Platform
          </p>

          <div className="mt-4 flex justify-center">
            <EnvironmentIndicator />
          </div>
        </div>

        {/* Error Alert Box */}
        {errorMessage && (
          <div className="mb-6 p-3.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-start space-x-2.5 animate-in fade-in">
            <AlertCircle size={16} className="text-red-400 shrink-0 mt-0.5" />
            <div className="flex-1 leading-relaxed">{errorMessage}</div>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSignIn} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-foray-muted mb-1.5 uppercase tracking-wider">
              Administrator Email
            </label>
            <div className="relative">
              <Mail
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foray-subtle"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@foray.app"
                required
                className="w-full pl-10 pr-3.5 py-2.5 bg-foray-bg border border-foray-border rounded-lg text-sm text-foray-text placeholder:text-foray-subtle focus:outline-none focus:border-foray-accent transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-foray-muted mb-1.5 uppercase tracking-wider">
              Secure Password
            </label>
            <div className="relative">
              <Lock
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foray-subtle"
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                className="w-full pl-10 pr-3.5 py-2.5 bg-foray-bg border border-foray-border rounded-lg text-sm text-foray-text placeholder:text-foray-subtle focus:outline-none focus:border-foray-accent transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-2.5 px-4 bg-foray-accent hover:bg-foray-accent-hover text-foray-bg font-semibold rounded-lg text-sm flex items-center justify-center space-x-2 transition-all shadow-md disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Authenticating...</span>
              </>
            ) : (
              <>
                <span>Sign In to FORAY Control</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        {/* Security Notice */}
        <div className="mt-8 pt-6 border-t border-foray-border/60 text-center">
          <div className="flex items-center justify-center space-x-1.5 text-[11px] text-foray-subtle font-mono">
            <Shield size={12} className="text-foray-accent" />
            <span>Authorized Personnel & Audited Access Only</span>
          </div>
        </div>
      </div>
    </div>
  );
}

