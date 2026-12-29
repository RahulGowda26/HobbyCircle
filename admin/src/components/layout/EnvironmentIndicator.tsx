'use client';

import React from 'react';

interface EnvironmentIndicatorProps {
  className?: string;
  condensed?: boolean;
}

export function EnvironmentIndicator({
  className = '',
  condensed = false,
}: EnvironmentIndicatorProps) {
  const env = (process.env.NEXT_PUBLIC_ENVIRONMENT || 'development').toUpperCase();
  const projectRef = process.env.NEXT_PUBLIC_PROJECT_REF || 'cbhwklzzitphvmfykvea';
  const isProd = env === 'PRODUCTION';

  return (
    <div
      className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-md text-xs font-mono font-medium border transition-colors ${
        isProd
          ? 'bg-red-950/40 border-red-500/30 text-red-400'
          : 'bg-emerald-950/30 border-emerald-500/25 text-emerald-400'
      } ${className}`}
      title={`Database Reference: ${projectRef}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          isProd ? 'bg-red-400 animate-pulse' : 'bg-emerald-400'
        }`}
      />
      <span className="tracking-wide">{env}</span>
      {!condensed && (
        <span className="text-foray-subtle font-normal border-l border-foray-border pl-1.5 hidden sm:inline">
          {projectRef.slice(0, 8)}...
        </span>
      )}
    </div>
  );
}

