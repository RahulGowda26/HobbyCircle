'use client';

import React, { useState } from 'react';
import { CheckCircle2, XCircle, X } from 'lucide-react';
import { resolveReportAction } from '../actions';

interface ReportResolutionActionsProps {
  reportId: string;
  userId: string;
  currentStatus: string;
}

export function ReportResolutionActions({
  reportId,
  userId,
  currentStatus,
}: ReportResolutionActionsProps) {
  const [activeForm, setActiveForm] = useState<'resolved' | 'dismissed' | null>(null);
  const [notes, setNotes] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleResolve(e: React.FormEvent) {
    e.preventDefault();
    if (!activeForm) return;

    setLoading(true);
    setError(null);

    const res = await resolveReportAction(
      reportId,
      activeForm,
      notes,
      actionTaken,
      userId
    );
    setLoading(false);

    if (res.success) {
      setActiveForm(null);
      setNotes('');
      setActionTaken('');
    } else {
      setError(res.error || 'Failed to update report.');
    }
  }

  if (currentStatus === 'resolved') {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
        <CheckCircle2 className="w-3 h-3" />
        Resolved
      </span>
    );
  }

  if (currentStatus === 'dismissed') {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
        <XCircle className="w-3 h-3" />
        Dismissed
      </span>
    );
  }

  if (!activeForm) {
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setActiveForm('resolved');
            setActionTaken('Account warned / disciplinary action applied');
          }}
          className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20 transition-colors"
        >
          <CheckCircle2 className="w-3 h-3" />
          Resolve
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveForm('dismissed');
            setActionTaken('No violation found / false report');
          }}
          className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded bg-slate-500/10 text-slate-300 border border-slate-500/30 hover:bg-slate-500/20 transition-colors"
        >
          <XCircle className="w-3 h-3" />
          Dismiss
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleResolve} className="mt-2 p-2 bg-[#141C25] border border-[#25313D] rounded-lg space-y-2">
      <div className="flex items-center justify-between text-[11px] font-semibold">
        <span className={activeForm === 'resolved' ? 'text-emerald-400' : 'text-slate-400'}>
          Mark Report as {activeForm === 'resolved' ? 'Resolved' : 'Dismissed'}
        </span>
        <button
          type="button"
          onClick={() => setActiveForm(null)}
          className="text-slate-400 hover:text-white"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {error && <p className="text-[10px] text-red-400">{error}</p>}

      <input
        type="text"
        required
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Resolution notes & explanation..."
        className="w-full bg-[#090D12] border border-[#25313D] focus:border-[#D7A75C] text-xs text-white rounded p-1.5 placeholder-slate-500"
      />

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={() => setActiveForm(null)}
          className="px-2 py-1 text-[11px] text-slate-400 hover:text-white"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading || !notes.trim()}
          className={`px-2.5 py-1 text-[11px] font-semibold rounded text-white disabled:opacity-50 ${
            activeForm === 'resolved'
              ? 'bg-emerald-600 hover:bg-emerald-500'
              : 'bg-slate-700 hover:bg-slate-600'
          }`}
        >
          {loading ? 'Submitting...' : 'Save Decision'}
        </button>
      </div>
    </form>
  );
}

