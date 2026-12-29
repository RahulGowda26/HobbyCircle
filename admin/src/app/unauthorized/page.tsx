import React from 'react';
import Link from 'next/link';
import { createClient } from '../../lib/supabase/server';
import { ShieldAlert, ArrowLeft, LogOut } from 'lucide-react';
import { EnvironmentIndicator } from '../../components/layout/EnvironmentIndicator';

export default async function UnauthorizedPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-foray-bg">
      <div className="w-full max-w-lg bg-foray-surface border border-foray-border rounded-2xl p-8 text-center shadow-2xl">
        <div className="w-14 h-14 rounded-2xl bg-red-950/40 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto mb-5 shadow-inner">
          <ShieldAlert size={28} />
        </div>

        <div className="mb-3">
          <EnvironmentIndicator />
        </div>

        <h1 className="text-xl font-bold text-foray-text mt-3">
          Administrative Privileges Required
        </h1>

        <p className="text-xs text-foray-muted mt-2 leading-relaxed">
          The signed-in account <span className="font-mono text-foray-text font-semibold">{user?.email || 'current user'}</span> is authenticated, but has not been granted administrative privileges in the FORAY Control RBAC system.
        </p>

        <div className="my-6 p-4 rounded-xl bg-foray-bg border border-foray-border text-left space-y-2 text-xs">
          <div className="text-[11px] font-mono uppercase tracking-wider text-foray-subtle font-semibold">
            Security & Access Boundary
          </div>
          <p className="text-foray-muted leading-relaxed">
            FORAY Control access requires an explicit role assignment in <code className="font-mono text-foray-accent">admin.role_assignments</code>. Contact a Super Administrator to provision your role.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/login"
            className="w-full sm:w-auto px-4 py-2 bg-foray-surface-elevated hover:bg-foray-surface-hover border border-foray-border rounded-lg text-xs font-semibold text-foray-text flex items-center justify-center space-x-1.5 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Switch Account</span>
          </Link>

          <Link
            href="/api/auth/signout"
            className="w-full sm:w-auto px-4 py-2 bg-red-950/30 hover:bg-red-900/40 border border-red-500/30 rounded-lg text-xs font-semibold text-red-300 flex items-center justify-center space-x-1.5 transition-colors"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

