'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { CommandPalette } from '../command/CommandPalette';
import type { AdminContext } from '../../lib/auth/rbac';

interface AdminShellProps {
  children: React.ReactNode;
  adminContext: AdminContext | null;
}

export function AdminShell({ children, adminContext }: AdminShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);

  // If viewing bare layout pages like login or unauthorized
  const isBarePage = pathname === '/login' || pathname === '/unauthorized';

  // Keyboard shortcut listener for Cmd+K / Ctrl+K
  useEffect(() => {
    if (isBarePage) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isBarePage]);

  if (isBarePage) {
    return <div className="min-h-screen bg-foray-bg text-foray-text flex flex-col">{children}</div>;
  }

  return (
    <div className="min-h-screen bg-foray-bg text-foray-text flex">
      {/* Sidebar Navigation */}
      <Sidebar
        adminContext={adminContext}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar
          adminContext={adminContext}
          onOpenCommand={() => setIsCommandOpen(true)}
          onToggleMobileMenu={() => setIsMobileOpen((prev) => !prev)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Global Command Palette */}
      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
      />
    </div>
  );
}
