import React from 'react';
import Link from 'next/link';
import { DomainIcon } from './DomainIcon';
import { Shield, Database, Lock, CheckCircle2, Clock, ChevronRight } from 'lucide-react';

interface DomainPlaceholderProps {
  domainNumber: number;
  title: string;
  subtitle: string;
  iconName: string;
  requiredPermission: string;
  tables: string[];
  plannedFeatures: string[];
  phase: number;
}

export function DomainPlaceholder({
  domainNumber,
  title,
  subtitle,
  iconName,
  requiredPermission,
  tables,
  plannedFeatures,
  phase,
}: DomainPlaceholderProps) {
  return (
    <div className="space-y-6">
      {/* Domain Header Card */}
      <div className="bg-foray-surface border border-foray-border rounded-xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 rounded-xl bg-foray-accent-muted border border-foray-accent/40 flex items-center justify-center text-foray-accent shrink-0 shadow-inner">
              <DomainIcon name={iconName} size={24} />
            </div>
            <div>
              <div className="flex items-center space-x-2.5">
                <h1 className="text-xl font-bold text-foray-text">{title}</h1>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-foray-bg border border-foray-border text-foray-accent font-semibold">
                  DOMAIN {domainNumber}
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-400 font-medium">
                  PHASE {phase} ROADMAP
                </span>
              </div>
              <p className="text-sm text-foray-muted mt-1 max-w-2xl">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center space-x-2 text-xs font-mono">
            <div className="px-3 py-1.5 rounded-lg bg-foray-bg border border-foray-border text-foray-subtle flex items-center space-x-1.5">
              <Lock size={12} className="text-foray-accent" />
              <span>{requiredPermission}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: Foundation Status & Planned Capabilities */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Authoritative Database Tables */}
        <div className="bg-foray-surface border border-foray-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2 text-xs font-semibold text-foray-text uppercase tracking-wider">
              <Database size={15} className="text-foray-accent" />
              <span>Integrated Backend Entities</span>
            </div>
            <span className="text-[11px] font-mono text-emerald-400 flex items-center space-x-1">
              <CheckCircle2 size={12} />
              <span>Schema Verified</span>
            </span>
          </div>

          <p className="text-xs text-foray-muted mb-4">
            Authoritative Supabase tables mapped to this domain. Phase 1 provides schema governance and RBAC verification without duplicate tables.
          </p>

          <div className="flex flex-wrap gap-2">
            {tables.map((table) => (
              <span
                key={table}
                className="px-2.5 py-1 rounded bg-foray-bg border border-foray-border text-xs font-mono text-foray-text"
              >
                {table}
              </span>
            ))}
          </div>
        </div>

        {/* Planned Operations in Roadmap */}
        <div className="bg-foray-surface border border-foray-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2 text-xs font-semibold text-foray-text uppercase tracking-wider">
              <Clock size={15} className="text-foray-accent" />
              <span>Phase Roadmap Deliverables</span>
            </div>
            <span className="text-[11px] font-mono text-foray-subtle">
              Phase {phase} Scope
            </span>
          </div>

          <ul className="space-y-2.5 text-xs text-foray-muted">
            {plannedFeatures.map((feat, idx) => (
              <li key={idx} className="flex items-start space-x-2">
                <ChevronRight size={14} className="text-foray-accent shrink-0 mt-0.5" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

