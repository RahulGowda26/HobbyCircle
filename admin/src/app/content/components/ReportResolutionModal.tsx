'use client';

import React, { useState } from 'react';
import {
  AlertOctagon,
  CheckCircle,
  XCircle,
  ArrowUpRight,
  Search,
  X,
  AlertTriangle,
} from 'lucide-react';
import { resolveContentReportAction } from '../actions';

interface ReportResolutionModalProps {
  report: {
    id: string;
    content_type: string;
    content_id: string;
    reason: string;
    details: string | null;
    reporter_username: string | null;
    status: string;
  };
  onClose: () => void;
  onSuccess?: () => void;
}

export function ReportResolutionModal({
  report,
  onClose,
  onSuccess,
}: ReportResolutionModalProps) {
  const [status, setStatus] = useState<'investigating' | 'resolved' | 'dismissed' | 'escalated'>(
    'resolved'
  );
  const [actionTaken, setActionTaken] = useState('Content removed and warning issued');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await resolveContentReportAction(
        report.id,
        status,
        notes,
        actionTaken
      );
      if (!res.success) {
        setError(res.error || 'Failed to update report.');
        setLoading(false);
        return;
      }

      if (onSuccess) {
        onSuccess();
      }
      onClose();
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred.');
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-[#141C25] border border-[#25313D] rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#25313D] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20">
              <AlertOctagon size={18} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Process Content Report</h2>
              <p className="text-xs text-slate-400">
                Target: {report.content_type.toUpperCase()} • Reported by @{report.reporter_username || 'anonymous'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Report Reason */}
        <div className="px-6 py-3 bg-[#090D12] border-b border-[#25313D]/60 text-xs">
          <p className="font-mono text-[10px] text-slate-400 uppercase tracking-wider mb-1">
            Violation Claim
          </p>
          <p className="text-amber-400 font-medium">{report.reason}</p>
          {report.details && (
            <p className="text-slate-300 mt-1 italic">"{report.details}"</p>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex items-start gap-2.5 text-xs text-red-400">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Workflow Status Selection */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Resolution Disposition
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setStatus('resolved');
                  setActionTaken('Content moderated and author notified');
                }}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-all ${
                  status === 'resolved'
                    ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                    : 'border-[#25313D] bg-[#090D12] text-slate-400 hover:text-slate-200'
                }`}
              >
                <CheckCircle size={14} />
                <span>Resolve (Action Taken)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatus('dismissed');
                  setActionTaken('No policy violation detected; false report');
                }}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-all ${
                  status === 'dismissed'
                    ? 'border-slate-500/50 bg-slate-500/10 text-slate-300'
                    : 'border-[#25313D] bg-[#090D12] text-slate-400 hover:text-slate-200'
                }`}
              >
                <XCircle size={14} />
                <span>Dismiss (No Violation)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatus('investigating');
                  setActionTaken('Under review by trust & safety specialist');
                }}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-all ${
                  status === 'investigating'
                    ? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                    : 'border-[#25313D] bg-[#090D12] text-slate-400 hover:text-slate-200'
                }`}
              >
                <Search size={14} />
                <span>Mark Investigating</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatus('escalated');
                  setActionTaken('Escalated to senior legal & compliance team');
                }}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-all ${
                  status === 'escalated'
                    ? 'border-red-500/50 bg-red-500/10 text-red-300'
                    : 'border-[#25313D] bg-[#090D12] text-slate-400 hover:text-slate-200'
                }`}
              >
                <ArrowUpRight size={14} />
                <span>Escalate Incident</span>
              </button>
            </div>
          </div>

          {/* Action Taken */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Action Taken Summary
            </label>
            <input
              type="text"
              value={actionTaken}
              onChange={(e) => setActionTaken(e.target.value)}
              placeholder="e.g., Post removed, author warned"
              className="w-full bg-[#090D12] border border-[#25313D] rounded-lg p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#D7A75C]"
            />
          </div>

          {/* Reviewer Notes */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Internal Review Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Private administrative explanation..."
              className="w-full bg-[#090D12] border border-[#25313D] rounded-lg p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#D7A75C]"
            />
          </div>

          {/* Footer */}
          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#25313D]">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 bg-[#090D12] border border-[#25313D] rounded-lg text-xs font-medium text-slate-300 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-[#D7A75C] text-[#090D12] rounded-lg text-xs font-semibold hover:bg-[#e0b571] transition-colors disabled:opacity-50"
            >
              {loading ? 'Submitting...' : 'Confirm Resolution'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

