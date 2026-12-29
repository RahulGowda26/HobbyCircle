'use client';

import React from 'react';
import { Search, Bell, Menu, Shield } from 'lucide-react';
import { Breadcrumbs } from './Breadcrumbs';
import { EnvironmentIndicator } from './EnvironmentIndicator';
import type { AdminContext } from '../../lib/auth/rbac';

interface TopbarProps {
  adminContext: AdminContext | null;
  onOpenCommand: () => void;
  onToggleMobileMenu: () => void;
}

export function Topbar({
  adminContext,
  onOpenCommand,
  onToggleMobileMenu,
}: TopbarProps) {
  return (
    <header className="h-14 border-b border-foray-border bg-foray-surface/80 backdrop-blur-md sticky top-0 z-20 flex items-center justify-between px-4 sm:px-6">
      {/* Left: Mobile hamburger & Breadcrumbs */}
      <div className="flex items-center space-x-3 min-w-0">
        <button
          onClick={onToggleMobileMenu}
          className="lg:hidden p-1.5 text-foray-muted hover:text-foray-text hover:bg-foray-surface-elevated rounded-md"
          aria-label="Toggle Navigation"
        >
          <Menu size={18} />
        </button>
        <div className="hidden sm:block min-w-0">
          <Breadcrumbs />
        </div>
      </div>

      {/* Right Action Cluster */}
      <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
        {/* Command Search Shortcut Button */}
        <button
          onClick={onOpenCommand}
          className="flex items-center space-x-2 px-2.5 py-1.5 bg-foray-bg border border-foray-border rounded-lg text-xs text-foray-muted hover:text-foray-text hover:border-foray-border-light transition-all"
        >
          <Search size={14} className="text-foray-subtle" />
          <span className="hidden md:inline">Command Search...</span>
          <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-foray-surface border border-foray-border rounded text-foray-subtle">
            ⌘K
          </kbd>
        </button>

        {/* Permanent Environment Indicator */}
        <EnvironmentIndicator />

        {/* Notifications Entry Point */}
        <button
          className="relative p-2 text-foray-muted hover:text-foray-text hover:bg-foray-surface-elevated rounded-lg transition-colors border border-transparent hover:border-foray-border"
          aria-label="Notifications"
          title="Administrative System Notifications"
        >
          <Bell size={16} />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-foray-accent rounded-full ring-2 ring-foray-surface" />
        </button>

        {/* Admin Snapshot Badge */}
        {adminContext && (
          <div className="hidden sm:flex items-center space-x-2 pl-2 border-l border-foray-border">
            <div className="w-7 h-7 rounded-full bg-foray-accent-muted border border-foray-accent/40 flex items-center justify-center text-foray-accent font-semibold text-xs">
              {adminContext.email ? adminContext.email.charAt(0).toUpperCase() : 'A'}
            </div>
            <div className="hidden xl:block text-left text-xs leading-tight">
              <div className="font-medium text-foray-text truncate max-w-[140px]">
                {adminContext.email || 'Administrator'}
              </div>
              <div className="flex items-center text-[10px] font-mono text-foray-accent">
                <Shield size={10} className="mr-0.5" />
                <span>{adminContext.isSuperAdmin ? 'SUPER ADMIN' : adminContext.roles[0] || 'ADMIN'}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

