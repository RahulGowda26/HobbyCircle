'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Shield,
  Layers,
  X,
} from 'lucide-react';
import { FORAY_CONTROL_DOMAINS } from '../../lib/constants/navigation';
import { DomainIcon } from '../ui/DomainIcon';
import type { AdminContext } from '../../lib/auth/rbac';
import { createClient } from '../../lib/supabase/client';
import { useRouter } from 'next/navigation';

interface SidebarProps {
  adminContext: AdminContext | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  adminContext,
  collapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push('/login');
      router.refresh();
    } catch {
      window.location.href = '/login';
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-foray-surface border-r border-foray-border select-none">
      {/* Brand Header */}
      <div className="h-14 border-b border-foray-border flex items-center justify-between px-3.5 shrink-0">
        <Link
          href="/"
          className={`flex items-center space-x-2.5 transition-opacity ${
            collapsed ? 'justify-center w-full' : ''
          }`}
          onClick={onCloseMobile}
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-foray-accent to-[#A87A38] flex items-center justify-center text-foray-bg font-extrabold text-sm shadow-md shrink-0">
            F
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="font-bold text-sm tracking-wide text-foray-text">
                  FORAY
                </span>
                <span className="text-[10px] font-mono tracking-widest text-foray-accent uppercase font-bold px-1.5 py-0.2 bg-foray-accent-muted border border-foray-accent/30 rounded">
                  CONTROL
                </span>
              </div>
              <p className="text-[10px] text-foray-subtle truncate">
                Enterprise Operating Platform
              </p>
            </div>
          )}
        </Link>

        {/* Mobile close button */}
        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1 text-foray-muted hover:text-foray-text rounded"
          aria-label="Close Sidebar"
        >
          <X size={18} />
        </button>
      </div>

      {/* Domain Navigation List */}
      <div className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
        {!collapsed && (
          <div className="px-2 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-foray-subtle flex items-center justify-between">
            <span>Platform Domains</span>
            <span>14 Domains</span>
          </div>
        )}

        {FORAY_CONTROL_DOMAINS.map((domain) => {
          const isActive =
            domain.href === '/'
              ? pathname === '/'
              : pathname === domain.href || pathname.startsWith(`${domain.href}/`);

          return (
            <Link
              key={domain.id}
              href={domain.href}
              onClick={onCloseMobile}
              title={collapsed ? `${domain.name} (D${domain.domainNumber})` : domain.description}
              className={`flex items-center rounded-lg transition-all text-xs font-medium ${
                collapsed
                  ? 'justify-center py-2.5 px-0'
                  : 'px-2.5 py-2 space-x-2.5'
              } ${
                isActive
                  ? 'bg-foray-accent-muted text-foray-accent font-semibold border border-foray-accent/40 shadow-sm'
                  : 'text-foray-muted hover:bg-foray-surface-elevated hover:text-foray-text border border-transparent'
              }`}
            >
              <div
                className={`flex items-center justify-center shrink-0 ${
                  isActive ? 'text-foray-accent' : 'text-foray-subtle group-hover:text-foray-muted'
                }`}
              >
                <DomainIcon name={domain.iconName} size={16} />
              </div>

              {!collapsed && (
                <div className="flex-1 flex items-center justify-between min-w-0">
                  <span className="truncate">{domain.name}</span>
                  <span
                    className={`text-[9px] font-mono px-1 py-0.2 rounded shrink-0 ml-1.5 ${
                      isActive
                        ? 'bg-foray-accent text-foray-bg font-bold'
                        : 'text-foray-subtle bg-foray-bg/60'
                    }`}
                  >
                    D{domain.domainNumber}
                  </span>
                </div>
              )}
            </Link>
          );
        })}
      </div>

      {/* Admin Profile & Collapse Footer */}
      <div className="p-2 border-t border-foray-border bg-foray-surface-elevated/40 shrink-0">
        {/* Administrator Context */}
        {adminContext && !collapsed && (
          <div className="px-2 py-2 mb-1 rounded-lg bg-foray-bg/70 border border-foray-border text-xs">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-foray-subtle">
                Active Admin
              </span>
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-foray-accent-muted text-foray-accent border border-foray-accent/30 font-semibold">
                {adminContext.isSuperAdmin ? 'SUPER ADMIN' : adminContext.roles[0] || 'ADMIN'}
              </span>
            </div>
            <p className="text-[11px] text-foray-text font-medium truncate">
              {adminContext.email}
            </p>
          </div>
        )}

        <div className={`flex items-center ${collapsed ? 'flex-col space-y-1' : 'justify-between'}`}>
          {/* Sign Out Action */}
          <button
            onClick={handleSignOut}
            className={`flex items-center rounded-md text-xs text-foray-muted hover:text-red-400 hover:bg-red-950/20 transition-colors p-2 ${
              collapsed ? 'w-full justify-center' : 'space-x-1.5 px-2.5'
            }`}
            title="Sign Out"
          >
            <LogOut size={15} />
            {!collapsed && <span>Sign Out</span>}
          </button>

          {/* Desktop Collapse Toggle */}
          <button
            onClick={onToggleCollapse}
            className="hidden lg:flex items-center justify-center p-2 text-foray-muted hover:text-foray-text hover:bg-foray-surface-elevated rounded-md transition-colors"
            title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 z-30 ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className={`fixed top-0 bottom-0 left-0 ${collapsed ? 'w-16' : 'w-64'} transition-all duration-200`}>
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/70 backdrop-blur-sm transition-opacity"
          onClick={onCloseMobile}
        />
      )}

      {/* Mobile Drawer */}
      <div
        className={`lg:hidden fixed top-0 bottom-0 left-0 z-50 w-72 transform transition-transform duration-200 ease-in-out ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </div>
    </>
  );
}

