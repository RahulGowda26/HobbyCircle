'use client';

import React, { useState } from 'react';
import {
  History,
  X,
  RotateCcw,
  CheckCircle2,
  Clock,
  Archive,
  ArrowRight,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import { rollbackConfigAction } from '../actions';

export interface VersionRecord {
  id: string;
  scope: string;
  version: number;
  status: 'published' | 'superseded' | 'draft' | 'archived';
  environment: string;
  title: string;
  description?: string;
  sections_count?: number;
  created_at: string;
  published_at?: string;
  rollback_from_version?: number;
  creator_email?: string;
  publisher_email?: string;
}

interface VersionHistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  versions: VersionRecord[];
  scope: string;
  environment: string;
  onRollbackComplete?: () => void;
}

export function VersionHistoryDrawer({
  isOpen,
  onClose,
  versions,
  scope,
  environment,
  onRollbackComplete,
}: VersionHistoryDrawerProps) {
  const [selectedTargetVersion, setSelectedTargetVersion] = useState<VersionRecord | null>(null);
  const [rollbackReason, setRollbackReason] = useState('');
  const [isRollingBack, setIsRollingBack] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  if (!isOpen) return null;

  const handleExecuteRollback = async () => {
    if (!selectedTargetVersion) return;
    setIsRollingBack(true);
    setFeedback(null);

    try {
      const res = await rollbackConfigAction(
        scope,
        selectedTargetVersion.version,
        environment,
        rollbackReason.trim() || `Admin rollback to v${selectedTargetVersion.version}`
      );

      if (!res.success) {
        setFeedback({ type: 'error', message: res.error || 'Rollback failed.' });
      } else {
        setFeedback({
          type: 'success',
          message: res.message || `Successfully rolled back to v${selectedTargetVersion.version}.`,
        });
        setTimeout(() => {
          setSelectedTargetVersion(null);
          onRollbackComplete?.();
        }, 1200);
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Rollback failed unexpectedly.' });
    } finally {
      setIsRollingBack(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-sm flex justify-end animate-fadeIn">
      <div className="w-full max-w-xl bg-[#0E141C] border-l border-[#25313D] h-full flex flex-col shadow-2xl">
        {/* Drawer Header */}
        <div className="p-5 border-b border-[#25313D] flex items-center justify-between bg-[#141C25]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#D7A75C]/15 flex items-center justify-center text-[#D7A75C]">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Configuration Version History
              </h2>
              <p className="text-xs text-gray-400">
                Scope: <span className="text-[#D7A75C] font-mono">{scope}</span> · Env:{' '}
                <span className="text-emerald-400 uppercase font-mono">{environment}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1E2937] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`m-4 p-3 rounded-lg text-xs flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'
                : 'bg-rose-500/10 border border-rose-500/30 text-rose-400'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Versions List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 scrollbar-thin scrollbar-thumb-[#25313D]">
          {versions.length === 0 ? (
            <div className="text-center py-12 text-gray-500 text-xs">
              No historical versions recorded for this scope.
            </div>
          ) : (
            versions.map((ver) => {
              const isCurrentPublished = ver.status === 'published';

              return (
                <div
                  key={ver.id}
                  className={`p-4 rounded-xl border transition-all ${
                    isCurrentPublished
                      ? 'bg-[#14202D] border-emerald-500/40 ring-1 ring-emerald-500/20'
                      : 'bg-[#141C25] border-[#25313D] hover:border-[#384859]'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-[#1C2633] text-white border border-[#2B3B4E]">
                        v{ver.version}
                      </span>
                      <span
                        className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                          ver.status === 'published'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : ver.status === 'draft'
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                            : 'bg-gray-700/30 text-gray-400 border border-gray-700/50'
                        }`}
                      >
                        {ver.status}
                      </span>
                      {ver.rollback_from_version && (
                        <span className="text-[10px] text-purple-400 flex items-center gap-0.5 font-mono">
                          <RotateCcw className="w-3 h-3" />
                          <span>from v{ver.rollback_from_version}</span>
                        </span>
                      )}
                    </div>

                    {!isCurrentPublished && ver.status !== 'draft' && (
                      <button
                        onClick={() => {
                          setSelectedTargetVersion(ver);
                          setRollbackReason('');
                        }}
                        className="px-2.5 py-1 text-xs font-medium text-[#D7A75C] hover:bg-[#D7A75C]/10 border border-[#D7A75C]/30 rounded-lg flex items-center gap-1 transition"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Rollback</span>
                      </button>
                    )}
                  </div>

                  <h3 className="text-sm font-semibold text-white mb-1">{ver.title}</h3>
                  {ver.description && (
                    <p className="text-xs text-gray-400 mb-2 leading-relaxed">{ver.description}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-[11px] text-gray-500 pt-2 border-t border-[#1F2936]">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-gray-400" />
                      <span>{new Date(ver.created_at).toLocaleString()}</span>
                    </span>
                    {ver.publisher_email && (
                      <span>
                        Published by:{' '}
                        <span className="text-gray-300 font-mono">{ver.publisher_email}</span>
                      </span>
                    )}
                    {ver.sections_count !== undefined && (
                      <span>{ver.sections_count} sections</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Confirmation Modal */}
        {selectedTargetVersion && (
          <div className="p-5 border-t border-[#25313D] bg-[#121923] animate-slideUp">
            <div className="flex items-start gap-3 mb-3">
              <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400 mt-0.5">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h4 className="text-sm font-bold text-white">Confirm Production Rollback</h4>
                <p className="text-xs text-gray-400 mt-0.5">
                  Are you sure you want to restore{' '}
                  <span className="text-white font-mono font-bold">
                    v{selectedTargetVersion.version}
                  </span>{' '}
                  ({selectedTargetVersion.title}) to the live {environment.toUpperCase()}{' '}
                  environment? This creates a new published version and updates mobile clients immediately.
                </p>
              </div>
            </div>

            <div className="mb-3">
              <label className="block text-xs font-semibold text-gray-400 mb-1">
                Reason for Rollback (recorded in Audit Log)
              </label>
              <input
                type="text"
                value={rollbackReason}
                onChange={(e) => setRollbackReason(e.target.value)}
                placeholder="e.g. Incompatible layout on smaller mobile screens"
                className="w-full bg-[#18212C] border border-[#273544] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#D7A75C]"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                disabled={isRollingBack}
                onClick={() => setSelectedTargetVersion(null)}
                className="px-3 py-1.5 text-xs font-medium text-gray-400 hover:text-white rounded-lg transition"
              >
                Cancel
              </button>
              <button
                disabled={isRollingBack}
                onClick={handleExecuteRollback}
                className="px-4 py-1.5 text-xs font-bold bg-[#D7A75C] hover:bg-[#E5C185] text-[#090D12] rounded-lg flex items-center gap-1.5 shadow-lg shadow-[#D7A75C]/20 transition disabled:opacity-50"
              >
                {isRollingBack ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>Confirm & Restore</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

