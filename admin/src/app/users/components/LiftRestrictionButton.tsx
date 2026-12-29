'use client';

import React, { useState } from 'react';
import { Unlock, X, Check } from 'lucide-react';
import { liftRestrictionAction } from '../actions';

interface LiftRestrictionButtonProps {
  restrictionId: string;
  userId: string;
  restrictionType: string;
}

export function LiftRestrictionButton({
  restrictionId,
  userId,
  restrictionType,
}: LiftRestrictionButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLift(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) return;

    setLoading(true);
    setError(null);

    const res = await liftRestrictionAction(restrictionId, reason, userId);
    setLoading(false);

    if (res.success) {
      setIsOpen(false);
      setReason('');
    } else {
      setError(res.error || 'Failed to lift restriction.');
    }
  }

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 transition-colors"
      >
        <Unlock className="w-3 h-3" />
        Lift Restriction
      </button>
    );
  }

  return (
    <form onSubmit={handleLift} className="mt-2 p-2.5 bg-[#090D12] border border-amber-500/40 rounded-lg space-y-2">
      <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
        <span>Lift {restrictionType}</span>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="text-slate-400 hover:text-white"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {error && <p className="text-[10px] text-red-400">{error}</p>}

      <input
        type="text"
        required
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Justification for lifting restriction..."
        className="w-full bg-[#141C25] border border-[#25313D] focus:border-amber-500 text-xs text-white rounded p-1.5 placeholder-slate-500"
      />

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="px-2 py-1 text-[11px] text-slate-400 hover:text-white"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading || !reason.trim()}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded bg-amber-600 hover:bg-amber-500 text-white disabled:opacity-50"
        >
          <Check className="w-3 h-3" />
          {loading ? 'Lifting...' : 'Confirm Lift'}
        </button>
      </div>
    </form>
  );
}

