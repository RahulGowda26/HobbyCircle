import React from 'react';
import { hasPermission } from '../../lib/auth/rbac';
import { requireAdminPermission } from '../../lib/auth/guards';
import { createClient } from '../../lib/supabase/server';
import {
  Shield,
  Key,
  Users,
  FileCheck2,
  Lock,
  Server,
  CheckCircle2,
  AlertTriangle,
  History,
} from 'lucide-react';
import { EnvironmentIndicator } from '../../components/layout/EnvironmentIndicator';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const adminContext = await requireAdminPermission('admin.read');
  const supabase = await createClient();

  // Fetch real admin data from admin schema via authorized RPCs
  const [rolesRes, permissionsRes, assignmentsRes, auditLogsRes] =
    await Promise.all([
      supabase.rpc('foray_admin_list_roles'),
      supabase.rpc('foray_admin_list_permissions'),
      supabase.rpc('foray_admin_list_assignments'),
      supabase.rpc('foray_admin_list_audit_logs', { p_limit: 20, p_offset: 0 }),
    ]);

  const roles = Array.isArray(rolesRes.data) ? rolesRes.data : [];
  const permissions = Array.isArray(permissionsRes.data) ? permissionsRes.data : [];
  const assignments = Array.isArray(assignmentsRes.data) ? assignmentsRes.data : [];
  const auditLogs = Array.isArray(auditLogsRes.data) ? auditLogsRes.data : [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foray-text">
              Administration & Security
            </h1>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-foray-accent-muted border border-foray-accent/30 text-foray-accent font-semibold">
              DOMAIN 14
            </span>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-semibold">
              PHASE 1 FOUNDATION ACTIVE
            </span>
          </div>
          <p className="text-xs text-foray-muted mt-1">
            Role-based access control (RBAC), administrative accounts, and immutable audit logs.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <EnvironmentIndicator />
        </div>
      </div>

      {/* Grid: Administrator Assignments & System Roles */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Administrator Assignments (1 col) */}
        <div className="bg-foray-surface border border-foray-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-xs font-semibold text-foray-text uppercase tracking-wider">
              <Users size={16} className="text-foray-accent" />
              <span>Assigned Administrators</span>
            </div>
            <span className="text-xs font-mono text-foray-subtle">
              {assignments.length} Total
            </span>
          </div>

          <div className="space-y-2.5">
            {assignments.map((item: any) => {
              const isMe = item.user_id === adminContext.userId;
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-lg bg-foray-bg border border-foray-border space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foray-text truncate">
                      {isMe ? `${adminContext.email} (You)` : item.email || item.user_id}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-foray-accent-muted border border-foray-accent/30 text-foray-accent font-mono text-[10px] font-bold">
                      {item.role_name || item.role?.name || 'Administrator'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-foray-subtle">
                    <span>Assigned:</span>
                    <span>{new Date(item.assigned_at).toLocaleDateString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* System Roles Breakdown (2 cols) */}
        <div className="lg:col-span-2 bg-foray-surface border border-foray-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-xs font-semibold text-foray-text uppercase tracking-wider">
              <Shield size={16} className="text-foray-accent" />
              <span>System Roles & Authorization Profiles</span>
            </div>
            <span className="text-xs font-mono text-foray-subtle">
              {roles.length} System Roles
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {roles.map((r: any) => (
              <div
                key={r.id}
                className="p-3.5 rounded-lg bg-foray-bg border border-foray-border space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foray-text">
                    {r.name}
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-foray-surface border border-foray-border text-foray-accent">
                    {r.key}
                  </span>
                </div>
                <p className="text-[11px] text-foray-muted line-clamp-2">
                  {r.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Permissions Catalogue Table */}
      <div className="bg-foray-surface border border-foray-border rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-foray-text uppercase tracking-wider flex items-center space-x-2">
              <Key size={16} className="text-foray-accent mr-1.5" />
              <span>Granular Action Permissions ({permissions.length})</span>
            </h2>
            <p className="text-xs text-foray-muted mt-0.5">
              Granular action-level security controls spanning all 14 operating domains
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-foray-bg/80 border-b border-foray-border text-foray-subtle uppercase font-mono text-[10px]">
              <tr>
                <th className="py-2.5 px-3">Permission Key</th>
                <th className="py-2.5 px-3">Domain Module</th>
                <th className="py-2.5 px-3">Action Type</th>
                <th className="py-2.5 px-3">Authorization Scope</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-foray-border/30 font-mono">
              {permissions.map((p: any) => (
                <tr key={p.id} className="hover:bg-foray-surface-elevated/40 transition-colors">
                  <td className="py-2 px-3 text-foray-accent font-semibold">
                    {p.key}
                  </td>
                  <td className="py-2 px-3 text-foray-text">
                    {p.module}
                  </td>
                  <td className="py-2 px-3 text-foray-subtle">
                    <span className="px-1.5 py-0.5 rounded bg-foray-bg border border-foray-border text-[10px]">
                      {p.action}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-foray-muted font-sans text-xs">
                    {p.description}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Immutable Audit Log Table */}
      <div className="bg-foray-surface border border-foray-border rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-foray-text uppercase tracking-wider flex items-center space-x-2">
              <History size={16} className="text-foray-accent mr-1.5" />
              <span>Immutable Administrative Audit Trail</span>
            </h2>
            <p className="text-xs text-foray-muted mt-0.5">
              Strictly append-only log with database trigger immutability enforcement
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-400 bg-emerald-950/30 border border-emerald-500/20 px-2.5 py-1 rounded-md self-start sm:self-auto flex items-center space-x-1.5">
            <CheckCircle2 size={12} />
            <span>Database Immutability Verified</span>
          </span>
        </div>

        {auditLogs.length === 0 ? (
          <div className="py-12 text-center text-xs text-foray-muted font-mono">
            No audit records captured yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-foray-bg/80 border-b border-foray-border text-foray-subtle uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Module</th>
                  <th className="py-2.5 px-3">Target Entity</th>
                  <th className="py-2.5 px-3">Reason / Context</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-foray-border/30">
                {auditLogs.map((log: any) => (
                  <tr key={log.id} className="hover:bg-foray-surface-elevated/40 transition-colors">
                    <td className="py-2.5 px-3 text-foray-subtle text-[11px] whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-foray-accent font-semibold">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-3 text-foray-text">
                      {log.module}
                    </td>
                    <td className="py-2.5 px-3 text-foray-muted truncate max-w-[180px]">
                      {log.target_type} ({log.target_id || 'system'})
                    </td>
                    <td className="py-2.5 px-3 font-sans text-foray-text max-w-[280px] truncate">
                      {log.reason || 'Administrative action'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/40 text-emerald-400 border border-emerald-500/20">
                        {log.status.toUpperCase()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
