'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  FileText,
  X,
  Lock,
  Unlock,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import {
  suspendUserAction,
  reactivateUserAction,
  restrictUserAction,
  liftRestrictionAction,
  addUserNoteAction,
  resolveReportAction,
} from '../actions';

interface UserModerationModalsProps {
  userId: string;
  username: string;
  accountStatus: string;
  activeRestrictions?: Array<{ id: string; restriction_type: string; reason: string }>;
  reports?: Array<{ id: string; reason: string; status: string; reporter_username?: string | null }>;
}

export function UserModerationModals({
  userId,
  username,
  accountStatus,
  activeRestrictions = [],
  reports = [],
}: UserModerationModalsProps) {
  const [activeModal, setActiveModal] = useState<
    'suspend' | 'reactivate' | 'restrict' | 'note' | 'lift_restrict' | 'resolve_report' | null
  >(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form states
  const [reason, setReason] = useState('');
  const [durationDays, setDurationDays] = useState<number | null>(7);
  const [restrictionType, setRestrictionType] = useState('feature_post');
  const [selectedRestrictionId, setSelectedRestrictionId] = useState('');
  const [selectedReportId, setSelectedReportId] = useState('');
  const [reportStatus, setReportStatus] = useState('resolved');
  const [reportNotes, setReportNotes] = useState('');
  const [reportActionTaken, setReportActionTaken] = useState('');
  const [noteText, setNoteText] = useState('');

  function closeModal() {
    setActiveModal(null);
    setError(null);
    setReason('');
    setNoteText('');
    setReportNotes('');
    setReportActionTaken('');
  }

  async function handleSuspend(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await suspendUserAction(userId, reason, durationDays);
    setLoading(false);

    if (res.success) {
      setSuccess(res.message || 'Account suspended.');
      closeModal();
    } else {
      setError(res.error || 'Failed to suspend account.');
    }
  }

  async function handleReactivate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await reactivateUserAction(userId, reason);
    setLoading(false);

    if (res.success) {
      setSuccess(res.message || 'Account reactivated.');
      closeModal();
    } else {
      setError(res.error || 'Failed to reactivate account.');
    }
  }

  async function handleRestrict(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await restrictUserAction(
      userId,
      restrictionType,
      reason,
      durationDays || 7
    );
    setLoading(false);

    if (res.success) {
      setSuccess(res.message || 'Restriction applied.');
      closeModal();
    } else {
      setError(res.error || 'Failed to restrict account.');
    }
  }

  async function handleLiftRestriction(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await liftRestrictionAction(selectedRestrictionId, reason, userId);
    setLoading(false);

    if (res.success) {
      setSuccess(res.message || 'Restriction lifted.');
      closeModal();
    } else {
      setError(res.error || 'Failed to lift restriction.');
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await addUserNoteAction(userId, noteText);
    setLoading(false);

    if (res.success) {
      setSuccess(res.message || 'Internal note saved.');
      closeModal();
    } else {
      setError(res.error || 'Failed to add note.');
    }
  }

  async function handleResolveReport(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await resolveReportAction(
      selectedReportId,
      reportStatus,
      reportNotes,
      reportActionTaken,
      userId
    );
    setLoading(false);

    if (res.success) {
      setSuccess(res.message || 'Report updated.');
      closeModal();
    } else {
      setError(res.error || 'Failed to update report.');
    }
  }

  return (
    <>
      {/* Action Buttons Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {accountStatus === 'suspended' ? (
          <button
            type="button"
            onClick={() => setActiveModal('reactivate')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Reactivate Account
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setActiveModal('suspend')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20 transition-colors"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Suspend Account
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveModal('restrict')}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/30 hover:bg-amber-500/20 transition-colors"
        >
          <Lock className="w-3.5 h-3.5" />
          Restrict Features
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('note')}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#141C25] text-slate-300 border border-[#25313D] hover:bg-[#25313D]/60 hover:text-white transition-colors"
        >
          <FileText className="w-3.5 h-3.5 text-[#D7A75C]" />
          Add Internal Note
        </button>
      </div>

      {/* Global Success Banner */}
      {success && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#141C25] border border-emerald-500/40 text-emerald-300 px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <span className="text-sm font-medium">{success}</span>
          <button
            onClick={() => setSuccess(null)}
            className="text-slate-400 hover:text-white ml-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MODAL 1: SUSPEND ACCOUNT */}
      {activeModal === 'suspend' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-[#141C25] border border-[#25313D] w-full max-w-lg rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#25313D]">
              <div className="flex items-center gap-2 text-red-400 font-semibold text-lg">
                <AlertTriangle className="w-5 h-5" />
                Suspend Account: @{username}
              </div>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSuspend} className="mt-4 flex flex-col gap-4">
              {error && (
                <div className="p-3 bg-red-950/40 border border-red-800/60 rounded-lg text-xs text-red-300">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Suspension Duration
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { label: '24 Hours', val: 1 },
                    { label: '3 Days', val: 3 },
                    { label: '7 Days', val: 7 },
                    { label: 'Indefinite', val: null },
                  ].map((d) => (
                    <button
                      key={d.label}
                      type="button"
                      onClick={() => setDurationDays(d.val)}
                      className={`py-2 px-2 text-xs rounded-lg border font-medium transition-colors ${
                        durationDays === d.val
                          ? 'bg-[#D7A75C]/15 border-[#D7A75C] text-[#D7A75C]'
                          : 'bg-[#090D12] border-[#25313D] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Mandatory Policy Justification & Reason *
                </label>
                <textarea
                  required
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Detail the specific Terms of Service violation, behavioral pattern, or safety concern..."
                  className="w-full bg-[#090D12] border border-[#25313D] focus:border-red-500 rounded-lg p-3 text-xs text-white placeholder-slate-500"
                />
              </div>

              <div className="text-xs text-slate-400 bg-red-950/20 border border-red-900/30 rounded-lg p-3">
                <p className="font-semibold text-red-400 mb-1">Enforcement Impact:</p>
                Account sessions will be immediately invalidated. User cannot log in, join
                activities, create communities, or send messages. Action is immutably logged.
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !reason.trim()}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-500 text-white disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Applying Suspension...' : 'Confirm Suspension'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: REACTIVATE ACCOUNT */}
      {activeModal === 'reactivate' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-[#141C25] border border-[#25313D] w-full max-w-lg rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#25313D]">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold text-lg">
                <ShieldCheck className="w-5 h-5" />
                Reactivate Account: @{username}
              </div>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReactivate} className="mt-4 flex flex-col gap-4">
              {error && (
                <div className="p-3 bg-red-950/40 border border-red-800/60 rounded-lg text-xs text-red-300">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Reactivation Justification & Rationale *
                </label>
                <textarea
                  required
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Record verification review result, appeal decision, or reason for lifting suspension..."
                  className="w-full bg-[#090D12] border border-[#25313D] focus:border-emerald-500 rounded-lg p-3 text-xs text-white placeholder-slate-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !reason.trim()}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Reactivating...' : 'Confirm Reactivation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: RESTRICT FEATURES */}
      {activeModal === 'restrict' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-[#141C25] border border-[#25313D] w-full max-w-lg rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#25313D]">
              <div className="flex items-center gap-2 text-amber-400 font-semibold text-lg">
                <Lock className="w-5 h-5" />
                Apply Feature Restriction: @{username}
              </div>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRestrict} className="mt-4 flex flex-col gap-4">
              {error && (
                <div className="p-3 bg-red-950/40 border border-red-800/60 rounded-lg text-xs text-red-300">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Restriction Scope
                </label>
                <select
                  value={restrictionType}
                  onChange={(e) => setRestrictionType(e.target.value)}
                  className="w-full bg-[#090D12] border border-[#25313D] focus:border-[#D7A75C] rounded-lg p-2.5 text-xs text-white"
                >
                  <option value="feature_post">Posting Restrict (Cannot publish social posts)</option>
                  <option value="feature_activity_create">Activity Restrict (Cannot create new activities)</option>
                  <option value="feature_chat">Chat Restrict (Muted in community and activity chats)</option>
                  <option value="full_restrict">Full Account Interaction Freeze</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Duration (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={durationDays || 7}
                  onChange={(e) => setDurationDays(parseInt(e.target.value, 10))}
                  className="w-full bg-[#090D12] border border-[#25313D] rounded-lg p-2.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Restriction Justification *
                </label>
                <textarea
                  required
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason for restriction (e.g. repeated spam posts, no-show disputes, toxic chat)..."
                  className="w-full bg-[#090D12] border border-[#25313D] focus:border-amber-500 rounded-lg p-3 text-xs text-white placeholder-slate-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !reason.trim()}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-500 text-white disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Applying...' : 'Apply Restriction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: INTERNAL NOTE */}
      {activeModal === 'note' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-[#141C25] border border-[#25313D] w-full max-w-lg rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#25313D]">
              <div className="flex items-center gap-2 text-[#D7A75C] font-semibold text-lg">
                <FileText className="w-5 h-5" />
                Add Internal Note: @{username}
              </div>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddNote} className="mt-4 flex flex-col gap-4">
              {error && (
                <div className="p-3 bg-red-950/40 border border-red-800/60 rounded-lg text-xs text-red-300">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Internal Administrative Note *
                </label>
                <textarea
                  required
                  rows={4}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Record customer support context, VIP verification notes, phone conversation details, or behavioral observations..."
                  className="w-full bg-[#090D12] border border-[#25313D] focus:border-[#D7A75C] rounded-lg p-3 text-xs text-white placeholder-slate-500"
                />
                <span className="block text-[11px] text-slate-500 mt-1">
                  Private to administrators. Never visible to users.
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !noteText.trim()}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#D7A75C] hover:bg-[#c4954d] text-slate-950 disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Saving Note...' : 'Save Internal Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
