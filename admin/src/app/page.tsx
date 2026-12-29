import React from 'react';
import Link from 'next/link';
import { requireAdminContext } from '../lib/auth/rbac';
import { createClient } from '../lib/supabase/server';
import {
  Users,
  Calendar,
  Building2,
  Shield,
  Activity,
  ArrowUpRight,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { FORAY_CONTROL_DOMAINS } from '../lib/constants/navigation';

export const dynamic = 'force-dynamic';

export default async function OverviewPage() {
  const adminContext = await requireAdminContext();
  const supabase = await createClient();

  // Fetch real database counts & recent audit logs via authorized RPCs
  const [statsRes, recentAuditsRes] = await Promise.all([
    supabase.rpc('foray_admin_get_overview_stats'),
    supabase.rpc('foray_admin_list_audit_logs', { p_limit: 5, p_offset: 0 }),
  ]);

  const stats = statsRes.data || {};
  const totalUsers = stats.total_users ?? 0;
  const totalActivities = stats.total_activities ?? 0;
  const totalCommunities = stats.total_communities ?? 0;
  const totalAuditLogs = stats.total_audit_logs ?? 0;
  const recentAudits = Array.isArray(recentAuditsRes.data) ? recentAuditsRes.data : [];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foray-text">
              Executive Overview
            </h1>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-foray-accent-muted border border-foray-accent/30 text-foray-accent font-semibold">
              DOMAIN 1
            </span>
          </div>
          <p className="text-xs text-foray-muted mt-1">
            Authoritative platform health, operational metrics, and real-time backend state.
          </p>
        </div>

        <div className="flex items-center space-x-3 text-xs">
          <span className="text-foray-subtle font-mono">
            Signed in as:{' '}
            <strong className="text-foray-text">{adminContext.email}</strong>
          </span>
          <span className="px-2 py-0.5 rounded bg-foray-accent-muted border border-foray-accent/30 text-foray-accent font-mono font-semibold">
            {adminContext.isSuperAdmin ? 'SUPER ADMIN' : adminContext.roles[0]}
          </span>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Users */}
        <div className="bg-foray-surface border border-foray-border rounded-xl p-5 hover:border-foray-border-light transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-foray-muted uppercase tracking-wider">
              Registered Users
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-950/40 border border-blue-500/20 text-blue-400 flex items-center justify-center">
              <Users size={16} />
            </div>
          </div>
          <div className="text-2xl font-bold text-foray-text font-mono">
            {totalUsers}
          </div>
          <div className="flex items-center text-[11px] text-foray-subtle mt-2 font-mono">
            <span className="text-emerald-400 mr-1.5 flex items-center">
              <CheckCircle2 size={12} className="mr-0.5" /> Live
            </span>
            <span>from public.profiles</span>
          </div>
        </div>

        {/* Live Activities */}
        <div className="bg-foray-surface border border-foray-border rounded-xl p-5 hover:border-foray-border-light transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-foray-muted uppercase tracking-wider">
              Total Activities
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-950/40 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Calendar size={16} />
            </div>
          </div>
          <div className="text-2xl font-bold text-foray-text font-mono">
            {totalActivities}
          </div>
          <div className="flex items-center text-[11px] text-foray-subtle mt-2 font-mono">
            <span className="text-emerald-400 mr-1.5 flex items-center">
              <CheckCircle2 size={12} className="mr-0.5" /> Live
            </span>
            <span>from public.activities</span>
          </div>
        </div>

        {/* Total Communities */}
        <div className="bg-foray-surface border border-foray-border rounded-xl p-5 hover:border-foray-border-light transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-foray-muted uppercase tracking-wider">
              Communities
            </span>
            <div className="w-8 h-8 rounded-lg bg-purple-950/40 border border-purple-500/20 text-purple-400 flex items-center justify-center">
              <Building2 size={16} />
            </div>
          </div>
          <div className="text-2xl font-bold text-foray-text font-mono">
            {totalCommunities}
          </div>
          <div className="flex items-center text-[11px] text-foray-subtle mt-2 font-mono">
            <span className="text-emerald-400 mr-1.5 flex items-center">
              <CheckCircle2 size={12} className="mr-0.5" /> Live
            </span>
            <span>from public.communities</span>
          </div>
        </div>

        {/* Immutable Audit Logs */}
        <div className="bg-foray-surface border border-foray-border rounded-xl p-5 hover:border-foray-border-light transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-foray-muted uppercase tracking-wider">
              Audit Trail Entries
            </span>
            <div className="w-8 h-8 rounded-lg bg-foray-accent-muted border border-foray-accent/30 text-foray-accent flex items-center justify-center">
              <Shield size={16} />
            </div>
          </div>
          <div className="text-2xl font-bold text-foray-text font-mono">
            {totalAuditLogs}
          </div>
          <div className="flex items-center text-[11px] text-foray-subtle mt-2 font-mono">
            <span className="text-foray-accent mr-1.5">Immutable</span>
            <span>from admin.audit_logs</span>
          </div>
        </div>
      </div>

      {/* Two Column Section: Recent Audits & 14 Domains Roadmap Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Audit Activity (Left 2 cols) */}
        <div className="lg:col-span-2 bg-foray-surface border border-foray-border rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-foray-text uppercase tracking-wider">
                Platform Audit Trail
              </h2>
              <p className="text-xs text-foray-muted mt-0.5">
                Append-only record of administrative mutations & privilege assignments
              </p>
            </div>
            <Link
              href="/admin-settings"
              className="text-xs font-mono text-foray-accent hover:underline flex items-center"
            >
              <span>View All</span>
              <ArrowUpRight size={13} className="ml-1" />
            </Link>
          </div>

          {recentAudits.length === 0 ? (
            <div className="py-8 text-center text-xs text-foray-muted font-mono">
              No audit trail records yet.
            </div>
          ) : (
            <div className="divide-y divide-foray-border/40">
              {recentAudits.map((log: any) => (
                <div key={log.id} className="py-3 flex items-start justify-between text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="px-2 py-0.5 rounded bg-foray-bg border border-foray-border text-[10px] font-mono font-semibold text-foray-accent">
                        {log.action}
                      </span>
                      <span className="text-foray-subtle font-mono text-[11px]">
                        [{log.module}]
                      </span>
                      <span className="text-foray-text font-medium">{log.reason || 'Administrative action'}</span>
                    </div>
                    <div className="text-[11px] text-foray-muted font-mono">
                      Target: {log.target_type} ({log.target_id || 'system'})
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-4 font-mono text-[11px] text-foray-subtle">
                    {new Date(log.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* System Architecture & Domain Status (Right 1 col) */}
        <div className="bg-foray-surface border border-foray-border rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-foray-text uppercase tracking-wider">
              Phase 1 Platform Foundation
            </h2>
            <p className="text-xs text-foray-muted mt-0.5">
              14 Approved FORAY Control Domains Status
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-foray-bg border border-foray-border">
              <span className="text-foray-muted">Next.js Version</span>
              <span className="font-mono text-foray-text font-semibold">15.1.7 (App Router)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-foray-bg border border-foray-border">
              <span className="text-foray-muted">React Version</span>
              <span className="font-mono text-foray-text font-semibold">19.0.0</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-foray-bg border border-foray-border">
              <span className="text-foray-muted">Database Engine</span>
              <span className="font-mono text-emerald-400 font-semibold">Supabase Postgres 17</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-foray-bg border border-foray-border">
              <span className="text-foray-muted">RBAC Schema</span>
              <span className="font-mono text-foray-accent font-semibold">admin schema (Active)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-foray-bg border border-foray-border">
              <span className="text-foray-muted">Audit Trail</span>
              <span className="font-mono text-emerald-400 font-semibold">Immutable Append-Only</span>
            </div>
          </div>

          <div className="pt-2 border-t border-foray-border">
            <Link
              href="/admin-settings"
              className="w-full py-2 px-3 rounded-lg bg-foray-accent-muted hover:bg-foray-accent/20 border border-foray-accent/40 text-foray-accent text-xs font-semibold flex items-center justify-center space-x-1.5 transition-colors"
            >
              <span>Manage Roles & Permissions</span>
              <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </div>

      {/* 14 Domains Grid Quick Jump */}
      <div className="bg-foray-surface border border-foray-border rounded-xl p-6">
        <div className="mb-5">
          <h2 className="text-sm font-semibold text-foray-text uppercase tracking-wider">
            All 14 Approved Operating Domains
          </h2>
          <p className="text-xs text-foray-muted mt-0.5">
            Full enterprise scope established in Phase 1 platform foundation
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {FORAY_CONTROL_DOMAINS.map((domain) => (
            <Link
              key={domain.id}
              href={domain.href}
              className="p-3.5 rounded-xl bg-foray-bg border border-foray-border hover:border-foray-accent/50 hover:bg-foray-surface-elevated/40 transition-all group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-foray-surface border border-foray-border text-foray-accent font-semibold">
                  D{domain.domainNumber}
                </span>
                <span className="text-[10px] font-mono text-foray-subtle group-hover:text-foray-accent transition-colors">
                  Open →
                </span>
              </div>
              <h3 className="text-xs font-semibold text-foray-text group-hover:text-foray-accent transition-colors">
                {domain.name}
              </h3>
              <p className="text-[11px] text-foray-muted line-clamp-2 mt-1">
                {domain.description}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
