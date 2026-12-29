'use client';

import React, { useState } from 'react';
import { Send, FileText } from 'lucide-react';
import { addUserNoteAction } from '../actions';

interface UserNoteInlineFormProps {
  userId: string;
}

export function UserNoteInlineForm({ userId }: UserNoteInlineFormProps) {
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;

    setLoading(true);
    setError(null);

    const res = await addUserNoteAction(userId, note);
    setLoading(false);

    if (res.success) {
      setNote('');
    } else {
      setError(res.error || 'Failed to add note.');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="pt-2 border-t border-[#25313D]/60 space-y-2">
      {error && <p className="text-[10px] text-red-400">{error}</p>}
      <div className="relative">
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add quick internal admin note..."
          className="w-full bg-[#090D12] border border-[#25313D] focus:border-[#D7A75C] focus:ring-1 focus:ring-[#D7A75C] rounded-lg p-2.5 text-xs text-white placeholder-slate-500 pr-20 transition-colors"
        />
        <button
          type="submit"
          disabled={loading || !note.trim()}
          className="absolute right-2 bottom-2.5 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-[#D7A75C] hover:bg-[#c4954d] text-slate-950 disabled:opacity-40 transition-colors"
        >
          <Send className="w-3 h-3" />
          {loading ? 'Saving...' : 'Post'}
        </button>
      </div>
    </form>
  );
}

